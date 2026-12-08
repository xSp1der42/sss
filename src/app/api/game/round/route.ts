import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";

import { artistToPublic, getArtistEntities, type ArtistEntity } from "@/lib/artists";
import { ACTIVE_CATEGORIES, isCategory, type Category } from "@/lib/categories";
import {
  dailyCategory,
  dailySeed,
  isPlayableDayKey,
  mulberry32,
} from "@/lib/daily";
import {
  isGameFeed,
  isGameKind,
  randomSourceCategory,
  type GameFeed,
  type GameKind,
} from "@/lib/game-config";
import { prisma } from "@/lib/prisma";
import { createRoundToken } from "@/lib/round-token";
import {
  MAX_PLAYLIST_TRACKS,
  getCatalogTracksByIds,
  type CatalogTrack,
} from "@/lib/track-catalog";
import type { PublicTrack } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const trackSelect = {
  id: true,
  title: true,
  artist: true,
  coverUrl: true,
  category: true,
  platformId: true,
  artistPlatformId: true,
  currentStreams: true,
} satisfies Prisma.TrackSelect;

type SelectedTrack = Prisma.TrackGetPayload<{ select: typeof trackSelect }>;

function publicTrack(track: SelectedTrack): PublicTrack {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    coverUrl: track.coverUrl,
    category: track.category as Category,
    platformId: track.platformId,
    artistPlatformId: track.artistPlatformId,
    kind: "TRACK",
  };
}

function randomItem<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Yandex rows keep the track's own chart listeners in `currentStreams`; 0 means
 * the public API has no per-track number for that song, so it cannot be part of
 * a number comparison. Spotify always has a value.
 */
function playableWhere(
  category: Category,
  extra: Prisma.TrackWhereInput = {},
): Prisma.TrackWhereInput {
  if (category !== "YANDEX") return { ...extra, category };

  const streams =
    extra.currentStreams && typeof extra.currentStreams === "object"
      ? { ...(extra.currentStreams as Record<string, unknown>) }
      : {};
  streams.gt = 0;

  return { ...extra, category, currentStreams: streams };
}

async function pickRandom(where: Prisma.TrackWhereInput): Promise<SelectedTrack | null> {
  const total = await prisma.track.count({ where });
  if (total === 0) return null;

  const skip = Math.floor(Math.random() * total);
  const [track] = await prisma.track.findMany({
    where,
    select: trackSelect,
    skip,
    take: 1,
  });

  return track ?? null;
}

/**
 * Deterministic pick for daily games: the same day + category + step always
 * yields the same track for every player.
 */
async function pickDaily(
  where: Prisma.TrackWhereInput,
  seed: number,
  step: number,
  exclude: Set<string>,
): Promise<SelectedTrack | null> {
  const total = await prisma.track.count({ where });
  if (total === 0) return null;

  const random = mulberry32(seed + step * 7919);
  const start = Math.floor(random() * total);

  for (let offset = 0; offset < total; offset += 1) {
    const [track] = await prisma.track.findMany({
      where,
      select: trackSelect,
      skip: (start + offset) % total,
      take: 1,
    });
    if (track && !exclude.has(track.id)) return track;
  }

  return null;
}

async function findArtist(
  category: Category,
  name: string,
): Promise<ArtistEntity | null> {
  const artists = await getArtistEntities(category);
  return artists.find((artist) => artist.name === name) ?? null;
}

function playlistTrack(track: CatalogTrack): PublicTrack {
  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    coverUrl: track.coverUrl,
    category: track.category,
    platformId: track.platformId,
    artistPlatformId: track.artistPlatformId,
    kind: "TRACK",
  };
}

function playlistGroups(tracks: CatalogTrack[]): Map<Category, CatalogTrack[]> {
  const groups = new Map<Category, CatalogTrack[]>();
  for (const track of tracks) {
    const group = groups.get(track.category) ?? [];
    group.push(track);
    groups.set(track.category, group);
  }
  return groups;
}

function distinctValues(tracks: CatalogTrack[]): number {
  return new Set(tracks.map((track) => track.streams)).size;
}

/**
 * Picks the second card of a playlist round. Same-platform pairs are
 * preferred so the numbers stay comparable, but a playlist that mixes
 * platforms still plays (the game then compares the raw values).
 */
function pickPlaylistRight(
  left: CatalogTrack,
  tracks: CatalogTrack[],
  groups: Map<Category, CatalogTrack[]>,
  exclude: Set<string>,
): { right: CatalogTrack; mixed: boolean } | null {
  const sameCategory = (groups.get(left.category) ?? []).filter(
    (track) => track.id !== left.id,
  );

  const sameCategoryCandidates = [
    sameCategory.filter(
      (track) => track.streams !== left.streams && !exclude.has(track.id),
    ),
    sameCategory.filter((track) => track.streams !== left.streams),
    sameCategory.filter((track) => !exclude.has(track.id)),
    sameCategory,
  ];
  for (const candidates of sameCategoryCandidates) {
    if (candidates.length > 0) {
      return { right: randomItem(candidates), mixed: false };
    }
  }

  const otherCategory = tracks.filter(
    (track) => track.id !== left.id && track.category !== left.category,
  );
  const otherCategoryCandidates = [
    otherCategory.filter((track) => !exclude.has(track.id)),
    otherCategory,
  ];
  for (const candidates of otherCategoryCandidates) {
    if (candidates.length > 0) {
      return { right: randomItem(candidates), mixed: true };
    }
  }

  return null;
}

/**
 * Playlists are intentionally separate from the main modes: any catalog
 * playlist with at least two tracks can start. Tracks may repeat between
 * rounds, so a three-track playlist still plays a full three-round run.
 */
async function buildPlaylistRound(
  playlistParam: string,
  keep: string | null,
  exclude: Set<string>,
): Promise<Response> {
  const ids = [
    ...new Set(
      playlistParam
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAX_PLAYLIST_TRACKS);

  const tracks = await getCatalogTracksByIds(ids);
  if (tracks.length < 2) {
    return NextResponse.json(
      {
        error:
          "В плейлисте слишком мало доступных треков. Добавьте минимум два трека из каталога.",
      },
      { status: 409 },
    );
  }

  const groups = playlistGroups(tracks);

  let left: CatalogTrack | null = null;
  if (keep) {
    left = tracks.find((track) => track.id === keep) ?? null;
    if (!left) {
      return NextResponse.json({ error: "Раунд устарел" }, { status: 404 });
    }
  } else {
    // Prefer a platform with at least two tracks, and when possible two
    // different values, so the first comparison is unambiguous.
    const pairGroups = [...groups.values()].filter((group) => group.length >= 2);
    const richGroups = pairGroups.filter((group) => distinctValues(group) >= 2);
    const candidates =
      richGroups.length > 0 ? richGroups : pairGroups;
    const pool =
      candidates.length > 0 ? randomItem(candidates) : tracks;
    const unseen = pool.filter((track) => !exclude.has(track.id));
    left = randomItem(unseen.length > 0 ? unseen : pool);
  }

  if (!left) {
    return NextResponse.json(
      { error: "Не удалось выбрать трек из плейлиста" },
      { status: 409 },
    );
  }

  const picked = pickPlaylistRight(left, tracks, groups, exclude);
  if (!picked) {
    return NextResponse.json(
      { error: "В плейлисте нужен ещё один трек." },
      { status: 409 },
    );
  }

  const { right } = picked;
  const roundId = createRoundToken(left.id, right.id, left.category, "TRACKS", {
    playlist: true,
    rightCategory: right.category,
  });

  return NextResponse.json({
    roundId,
    daily: null,
    feed: "MIX",
    kind: "TRACKS",
    sourceCategory: left.category,
    playlist: true,
    left: {
      ...playlistTrack(left),
      streams: left.streams,
    },
    right: {
      ...playlistTrack(right),
      previewPlatformId: right.platformId,
    },
  });
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requestedFeed = url.searchParams.get("feed") ?? url.searchParams.get("category");
  const requestedDay = url.searchParams.get("daily");
  const daily = isPlayableDayKey(requestedDay) ? requestedDay : null;

  const feed: GameFeed = isGameFeed(requestedFeed) ? requestedFeed : "SPOTIFY";
  let kind: GameKind = isGameKind(url.searchParams.get("kind"))
    ? (url.searchParams.get("kind") as GameKind)
    : "TRACKS";
  if (daily) kind = "TRACKS";

  const requestedSource = url.searchParams.get("source");
  const keep = url.searchParams.get("keep");
  const exclude = new Set(
    (url.searchParams.get("exclude") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean),
  );

  const playlistParam =
    url.searchParams.get("playlist") ?? url.searchParams.get("ids");
  if (!daily && playlistParam) {
    return buildPlaylistRound(playlistParam, keep, exclude);
  }

  let category: Category;
  if (daily) {
    category = dailyCategory(daily);
  } else if (isCategory(feed)) {
    category = feed;
  } else if (isCategory(requestedSource)) {
    category = requestedSource;
  } else {
    category = randomSourceCategory();
  }

  if (kind === "ARTISTS") {
    let artists = await getArtistEntities(category);
    let left = keep ? artists.find((artist) => artist.name === keep) ?? null : null;

    // Mixed artist rounds can arrive without a source hint. Try the other
    // platform before giving up on the kept card.
    if (keep && !left && feed === "MIX") {
      for (const candidate of ACTIVE_CATEGORIES) {
        if (candidate === category) continue;
        const otherArtists = await getArtistEntities(candidate);
        const otherLeft = otherArtists.find((artist) => artist.name === keep);
        if (otherLeft) {
          category = candidate;
          artists = otherArtists;
          left = otherLeft;
          break;
        }
      }
    }

    if (left) {
      // keep is already validated
    } else if (keep) {
      return NextResponse.json({ error: "Раунд устарел" }, { status: 404 });
    } else {
      left = randomItem(artists);
    }

    if (!left) {
      return NextResponse.json(
        { error: "В базе недостаточно артистов. Запустите npm run db:seed." },
        { status: 409 },
      );
    }

    const distinct = artists.filter(
      (artist) => artist.name !== left.name && artist.value !== left.value,
    );
    const fallback = artists.filter((artist) => artist.name !== left.name);
    const right = distinct.length > 0 ? randomItem(distinct) : randomItem(fallback);

    if (!right) {
      return NextResponse.json(
        { error: "Недостаточно артистов с разными значениями" },
        { status: 409 },
      );
    }

    const roundId = createRoundToken(left.name, right.name, category, "ARTISTS");

    return NextResponse.json({
      roundId,
      daily,
      feed,
      kind,
      sourceCategory: category,
      left: {
        ...artistToPublic(left),
        streams: left.value,
      },
      right: artistToPublic(right),
    });
  }

  const seed = daily ? dailySeed(daily, category) : 0;
  const step = exclude.size;

  let left: SelectedTrack | null = null;

  if (keep) {
    left = await prisma.track.findFirst({
      where: { id: keep },
      select: trackSelect,
    });
    if (!left) {
      return NextResponse.json({ error: "Раунд устарел" }, { status: 404 });
    }
    if (feed !== "MIX" && left.category !== feed) {
      return NextResponse.json({ error: "Раунд устарел" }, { status: 404 });
    }
    if (left.category === "YANDEX" && Number(left.currentStreams) <= 0) {
      return NextResponse.json({ error: "Раунд устарел" }, { status: 404 });
    }
    category = left.category as Category;
  } else {
    left = daily
      ? await pickDaily(playableWhere(category), seed, step, exclude)
      : await pickRandom(playableWhere(category));
  }

  if (!left) {
    return NextResponse.json(
      { error: "В базе слишком мало треков. Запустите npm run db:seed." },
      { status: 409 },
    );
  }

  exclude.add(left.id);

  let right = daily
    ? await pickDaily(
        playableWhere(category, { currentStreams: { not: left.currentStreams } }),
        seed,
        step + 1,
        exclude,
      )
    : await pickRandom(
        playableWhere(category, {
          id: { notIn: [...exclude] },
          currentStreams: { not: left.currentStreams },
        }),
      );

  if (!right) {
    // The database may be small; allow previously seen tracks as a last resort.
    right = await pickRandom(
      playableWhere(category, {
        id: { not: left.id },
        currentStreams: { not: left.currentStreams },
      }),
    );
  }

  if (!right) {
    return NextResponse.json(
      { error: "Недостаточно треков с разными значениями" },
      { status: 409 },
    );
  }

  const roundId = createRoundToken(left.id, right.id, category, "TRACKS");

  return NextResponse.json({
    roundId,
    daily,
    feed,
    kind,
    sourceCategory: category,
    left: {
      ...publicTrack(left),
      streams: Number(left.currentStreams),
    },
    right: {
      ...publicTrack(right),
      previewPlatformId: right.platformId,
    },
  });
}
