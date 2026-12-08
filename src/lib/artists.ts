import type { Category } from "@/lib/categories";
import { prisma } from "@/lib/prisma";
import type { PublicTrack } from "@/lib/types";

export type ArtistEntity = {
  name: string;
  category: Category;
  value: number;
  topTitle: string;
  coverUrl: string;
  platformId: string | null;
  artistPlatformId: string | null;
};

type CachedArtists = {
  expiresAt: number;
  artists: ArtistEntity[];
};

const CACHE_TTL_MS = 60_000;
const cache = new Map<Category, CachedArtists>();

/**
 * Spotify has cumulative track streams, so an artist score is the sum of the
 * artist's tracks in the seeded chart. For Yandex, the per-track value is the
 * track's own chart listeners, so the artist score comes from the separate
 * monthly-listeners field stored on every one of the artist's rows.
 */
async function buildArtists(category: Category): Promise<ArtistEntity[]> {
  const tracks = await prisma.track.findMany({
    where: { category },
    select: {
      artist: true,
      title: true,
      coverUrl: true,
      platformId: true,
      artistPlatformId: true,
      currentStreams: true,
      artistListeners: true,
    },
    orderBy: { currentStreams: "desc" },
  });

  const byArtist = new Map<string, ArtistEntity>();

  for (const track of tracks) {
    const streams = Number(track.currentStreams);
    const artistValue =
      category === "YANDEX"
        ? Number(track.artistListeners ?? track.currentStreams)
        : streams;
    const existing = byArtist.get(track.artist);

    if (!existing) {
      byArtist.set(track.artist, {
        name: track.artist,
        category,
        value: category === "YANDEX" ? artistValue : 0,
        topTitle: track.title,
        coverUrl: track.coverUrl,
        platformId: track.platformId,
        artistPlatformId: track.artistPlatformId,
      });
    }

    const artist = byArtist.get(track.artist);
    if (!artist) continue;

    artist.value =
      category === "SPOTIFY"
        ? artist.value + streams
        : Math.max(artist.value, artistValue);
  }

  return [...byArtist.values()].filter((artist) => artist.value > 0);
}

export async function getArtistEntities(category: Category): Promise<ArtistEntity[]> {
  const cached = cache.get(category);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.artists;
  }

  const artists = await buildArtists(category);
  cache.set(category, { artists, expiresAt: Date.now() + CACHE_TTL_MS });
  return artists;
}

export async function findArtistEntities(
  category: Category,
  names: string[],
): Promise<ArtistEntity[]> {
  const wanted = new Set(names);
  const artists = await getArtistEntities(category);
  return artists.filter((artist) => wanted.has(artist.name));
}

export function artistToPublic(artist: ArtistEntity): PublicTrack {
  return {
    id: artist.name,
    title: artist.name,
    artist: "Исполнитель",
    subtitle: artist.topTitle ? `Топ-трек: ${artist.topTitle}` : null,
    coverUrl: artist.coverUrl,
    category: artist.category,
    platformId: artist.platformId,
    artistPlatformId: artist.artistPlatformId,
    kind: "ARTIST",
  };
}
