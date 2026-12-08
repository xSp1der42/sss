import type { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  fetchSpotifyStreamTotals,
  fetchSpotifyTrack,
  hasSpotifyCredentials,
  searchSpotifyTrack,
} from "@/lib/sync/spotify";
import {
  fetchYandexChartListeners,
  fetchYandexMonthlyListeners,
  searchYandexArtist,
} from "@/lib/sync/yandex";

export type SyncSummary = {
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  spotify: {
    total: number;
    updated: number;
    unchanged: number;
    failed: number;
    metadataUpdated: number;
    chartLoaded: boolean;
  };
  yandex: {
    total: number;
    updated: number;
    unchanged: number;
    failed: number;
  };
  errors: string[];
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function syncSpotify(
  errors: string[],
): Promise<SyncSummary["spotify"]> {
  const stats: SyncSummary["spotify"] = {
    total: 0,
    updated: 0,
    unchanged: 0,
    failed: 0,
    metadataUpdated: 0,
    chartLoaded: false,
  };

  const tracks = await prisma.track.findMany({ where: { category: "SPOTIFY" } });
  stats.total = tracks.length;
  if (!tracks.length) return stats;

  const ids = new Set(
    tracks.map((track) => track.platformId).filter((id): id is string => Boolean(id)),
  );

  let totals = new Map<string, number>();
  try {
    totals = await fetchSpotifyStreamTotals(ids);
    stats.chartLoaded = totals.size > 0;
    if (!stats.chartLoaded) {
      errors.push("Spotify chart loaded but no matching tracks were found");
    }
  } catch (error) {
    errors.push(`Spotify chart: ${errorMessage(error)}`);
  }

  const metadataEnabled = hasSpotifyCredentials();
  const updates: Array<ReturnType<typeof prisma.track.update>> = [];

  for (const track of tracks) {
    try {
      let platformId = track.platformId;
      let meta = null;

      if (metadataEnabled) {
        try {
          if (platformId) meta = await fetchSpotifyTrack(platformId);
          if (!meta) meta = await searchSpotifyTrack(track.title, track.artist);
          if (meta) {
            platformId = meta.platformId;
            stats.metadataUpdated += 1;
          }
        } catch (error) {
          errors.push(`Spotify metadata ${track.title}: ${errorMessage(error)}`);
        }
      }

      const data: Prisma.TrackUpdateInput = {};
      const delivered = platformId ? totals.get(platformId) : undefined;

      if (delivered && delivered !== Number(track.currentStreams)) {
        data.currentStreams = BigInt(delivered);
        data.lastUpdated = new Date();
      }
      if (meta?.coverUrl && meta.coverUrl !== track.coverUrl) {
        data.coverUrl = meta.coverUrl;
      }
      if (meta?.popularity != null) {
        data.popularity = meta.popularity;
      }
      if (meta && !track.platformId) {
        data.platformId = meta.platformId;
      }

      if (Object.keys(data).length > 0) {
        updates.push(prisma.track.update({ where: { id: track.id }, data }));
        if (data.currentStreams) stats.updated += 1;
        else stats.unchanged += 1;
      } else {
        stats.unchanged += 1;
      }
    } catch (error) {
      stats.failed += 1;
      errors.push(`Spotify ${track.title}: ${errorMessage(error)}`);
    }
  }

  // A daily chart refresh changes tens of thousands of counters, so commit the
  // updates in batches instead of one autocommit per track.
  const batchSize = 500;
  for (let index = 0; index < updates.length; index += batchSize) {
    const batch = updates.slice(index, index + batchSize);
    try {
      await prisma.$transaction(batch);
    } catch (error) {
      stats.failed += batch.length;
      errors.push(`Spotify batch ${index / batchSize + 1}: ${errorMessage(error)}`);
    }
  }

  return stats;
}

async function syncYandex(errors: string[]): Promise<SyncSummary["yandex"]> {
  const stats: SyncSummary["yandex"] = {
    total: 0,
    updated: 0,
    unchanged: 0,
    failed: 0,
  };

  const tracks = await prisma.track.findMany({ where: { category: "YANDEX" } });
  stats.total = tracks.length;
  if (!tracks.length) return stats;

  // Artist monthly listeners are shared by every track of that artist, so fetch
  // the artist page once. Per-track chart listeners still come from the artist's
  // track list and are stored in `currentStreams`.
  const groups = new Map<
    string,
    { artistId: string | null; artistName: string; tracks: typeof tracks }
  >();

  for (const track of tracks) {
    const key = track.artistPlatformId
      ? `id:${track.artistPlatformId}`
      : `name:${track.artist.trim().toLowerCase()}`;
    const group = groups.get(key);
    if (group) {
      group.tracks.push(track);
    } else {
      groups.set(key, {
        artistId: track.artistPlatformId,
        artistName: track.artist,
        tracks: [track],
      });
    }
  }

  let index = 0;
  for (const group of groups.values()) {
    try {
      let artistId = group.artistId;

      if (!artistId) {
        const artist = await searchYandexArtist(group.artistName);
        if (!artist) throw new Error("artist was not found in Yandex Music");
        artistId = String(artist.id);
      }

      const listeners = await fetchYandexMonthlyListeners(artistId);
      if (!listeners || listeners <= 0) {
        throw new Error("monthly listeners are not available");
      }

      const chartListeners = await fetchYandexChartListeners(artistId);

      let changed = 0;
      for (const track of group.tracks) {
        const trackListeners =
          (track.platformId && chartListeners.get(track.platformId)) || 0;
        const artistListeners = Number(track.artistListeners ?? 0);
        if (
          trackListeners === Number(track.currentStreams) &&
          listeners === artistListeners &&
          track.artistPlatformId === artistId
        ) {
          continue;
        }

        await prisma.track.update({
          where: { id: track.id },
          data: {
            currentStreams: BigInt(trackListeners),
            artistListeners: BigInt(listeners),
            artistPlatformId: artistId,
            lastUpdated: new Date(),
          },
        });
        changed += 1;
      }

      stats.updated += changed;
      stats.unchanged += group.tracks.length - changed;
    } catch (error) {
      stats.failed += group.tracks.length;
      errors.push(`Yandex ${group.artistName}: ${errorMessage(error)}`);
    }

    index += 1;
    if (index < groups.size) await sleep(250);
  }

  return stats;
}

export async function syncTracks(): Promise<SyncSummary> {
  const startedAt = new Date();
  const errors: string[] = [];

  const spotify = await syncSpotify(errors);
  const yandex = await syncYandex(errors);

  const finishedAt = new Date();

  return {
    startedAt: startedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    spotify,
    yandex,
    errors: errors.slice(0, 30),
  };
}
