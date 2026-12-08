import type { Prisma } from "@prisma/client";

import type { Category } from "@/lib/categories";
import { prisma } from "@/lib/prisma";

/** Playlist-only minimums. Kept separate from normal modes so solo stays curated. */
export const PLAYLIST_MIN_STREAMS_BY_CATEGORY: Record<Category, number> = {
  SPOTIFY: 10_000_000,
  // Yandex per-track values are chart listeners, and only charted tracks carry
  // a real per-track number. 1 keeps them while excluding rows migrated to 0.
  YANDEX: 1,
};

export function minPlaylistStreams(category: Category): number {
  return PLAYLIST_MIN_STREAMS_BY_CATEGORY[category];
}

export const MAX_PLAYLIST_TRACKS = 100;

const catalogSelect = {
  id: true,
  title: true,
  artist: true,
  coverUrl: true,
  category: true,
  platformId: true,
  artistPlatformId: true,
  currentStreams: true,
} satisfies Prisma.TrackSelect;

type CatalogRow = Prisma.TrackGetPayload<{ select: typeof catalogSelect }>;

export type CatalogTrack = {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  category: Category;
  platformId: string | null;
  artistPlatformId: string | null;
  streams: number;
};

type IndexedTrack = CatalogRow & { search: string };

let cache: { expiresAt: number; tracks: IndexedTrack[] } | null = null;
const CACHE_TTL_MS = 60_000;

/** Unicode-aware normalization: SQLite LIKE is not case-insensitive for Cyrillic. */
export function normalizeSearch(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("ru-RU")
    .replace(/ё/g, "е")
    .replace(/\s+/g, " ")
    .trim();
}

function toPublic(row: CatalogRow): CatalogTrack {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist,
    coverUrl: row.coverUrl,
    category: row.category as Category,
    platformId: row.platformId,
    artistPlatformId: row.artistPlatformId,
    streams: Number(row.currentStreams),
  };
}

async function loadCatalog(): Promise<IndexedTrack[]> {
  if (cache && cache.expiresAt > Date.now()) return cache.tracks;

  const rows = await prisma.track.findMany({ select: catalogSelect });
  const tracks = rows
    .filter(
      (row) =>
        Number(row.currentStreams) >=
        minPlaylistStreams(row.category as Category),
    )
    .map((row) => ({
      ...row,
      search: normalizeSearch(`${row.title} ${row.artist}`),
    }));

  cache = { tracks, expiresAt: Date.now() + CACHE_TTL_MS };
  return tracks;
}

function byPopularity(a: IndexedTrack, b: IndexedTrack): number {
  return Number(b.currentStreams) - Number(a.currentStreams);
}

/** Popular tracks used as the default playlist search results. */
export async function popularCatalog(
  category: Category | null,
  limit = 20,
): Promise<CatalogTrack[]> {
  const tracks = await loadCatalog();
  return tracks
    .filter((track) => !category || track.category === category)
    .sort(byPopularity)
    .slice(0, limit)
    .map(toPublic);
}

export async function searchCatalog(
  query: string,
  category: Category | null,
  limit = 20,
): Promise<CatalogTrack[]> {
  const needle = normalizeSearch(query);
  if (needle.length === 0) return popularCatalog(category, limit);

  const tracks = await loadCatalog();
  const ranked: Array<{ track: CatalogRow; score: number }> = [];

  for (const track of tracks) {
    if (category && track.category !== category) continue;
    if (!track.search.includes(needle)) continue;

    const title = normalizeSearch(track.title);
    const artist = normalizeSearch(track.artist);
    let score = 1;
    if (artist === needle) score = 4;
    else if (artist.startsWith(needle)) score = 3;
    else if (title.startsWith(needle)) score = 2;

    ranked.push({ track, score });
  }

  ranked.sort(
    (a, b) =>
      b.score - a.score ||
      Number(b.track.currentStreams) - Number(a.track.currentStreams),
  );

  return ranked.slice(0, limit).map(({ track }) => toPublic(track));
}

/**
 * Resolve IDs through the database, preserving the caller's order. Used by
 * playlist import so the payload of a share link can never inject fake stats.
 */
export async function getCatalogTracksByIds(ids: string[]): Promise<CatalogTrack[]> {
  const unique = [...new Set(ids)].slice(0, MAX_PLAYLIST_TRACKS);
  if (unique.length === 0) return [];

  const rows = await prisma.track.findMany({
    where: { id: { in: unique } },
    select: catalogSelect,
  });
  const byId = new Map(rows.map((row) => [row.id, row]));

  return unique.flatMap((id) => {
    const row = byId.get(id);
    if (
      !row ||
      Number(row.currentStreams) < minPlaylistStreams(row.category as Category)
    ) {
      return [];
    }
    return [toPublic(row)];
  });
}
