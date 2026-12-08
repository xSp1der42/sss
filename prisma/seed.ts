import "dotenv/config";

import { PrismaClient } from "@prisma/client";

import { spotifyTracks, yandexTracks } from "./data/tracks";

const prisma = new PrismaClient();

async function seedTracks() {
  const rows = [
    ...spotifyTracks.map((track) => ({
      ...track,
      category: "SPOTIFY" as const,
      artistListeners: undefined as number | undefined,
    })),
    ...yandexTracks.map((track) => ({
      ...track,
      category: "YANDEX" as const,
      artistListeners: (track as { artistListeners?: number }).artistListeners,
    })),
  ];

  // The generated catalogue is large, so replace it in batches instead of
  // issuing one upsert per track.
  await prisma.track.deleteMany();

  const now = new Date();
  // MongoDB has no `createMany`, so insert concurrently in batches.
  const batchSize = 100;
  for (let index = 0; index < rows.length; index += batchSize) {
    const batch = rows.slice(index, index + batchSize);
    await Promise.all(
      batch.map((track) =>
        prisma.track.create({
          data: {
            category: track.category,
            title: track.title,
            artist: track.artist,
            coverUrl: track.coverUrl,
            platformId: track.platformId,
            artistPlatformId: track.artistPlatformId ?? null,
            currentStreams: BigInt(track.streams),
            artistListeners:
              track.artistListeners != null ? BigInt(track.artistListeners) : null,
            lastUpdated: now,
          },
        }),
      ),
    );
  }

  return rows.length;
}

async function main() {
  const tracks = await seedTracks();

  const [spotify, yandex] = await Promise.all([
    prisma.track.count({ where: { category: "SPOTIFY" } }),
    prisma.track.count({ where: { category: "YANDEX" } }),
  ]);

  console.log(`Seeded ${tracks} track rows (Spotify: ${spotify}, Yandex: ${yandex}).`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
