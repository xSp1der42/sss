import "dotenv/config";

import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

import { spotifyTracks, yandexTracks } from "./data/tracks";

const prisma = new PrismaClient();

type DemoUser = {
  email: string;
  name: string;
  password: string;
  scores: Array<{ category: "SPOTIFY" | "YANDEX"; score: number; daysAgo: number }>;
};

const demoUsers: DemoUser[] = [
  {
    email: "demo@higherlower.app",
    name: "Demo Player",
    password: "demo12345",
    scores: [
      { category: "SPOTIFY", score: 11, daysAgo: 8 },
      { category: "SPOTIFY", score: 6, daysAgo: 4 },
      { category: "YANDEX", score: 8, daysAgo: 3 },
      { category: "YANDEX", score: 5, daysAgo: 1 },
    ],
  },
  {
    email: "anna@higherlower.app",
    name: "Анна",
    password: "anna12345",
    scores: [
      { category: "SPOTIFY", score: 9, daysAgo: 9 },
      { category: "SPOTIFY", score: 12, daysAgo: 5 },
      { category: "SPOTIFY", score: 18, daysAgo: 2 },
      { category: "YANDEX", score: 7, daysAgo: 6 },
      { category: "YANDEX", score: 14, daysAgo: 1 },
    ],
  },
  {
    email: "max@higherlower.app",
    name: "Максим",
    password: "max12345",
    scores: [
      { category: "SPOTIFY", score: 7, daysAgo: 7 },
      { category: "SPOTIFY", score: 15, daysAgo: 3 },
      { category: "YANDEX", score: 10, daysAgo: 8 },
      { category: "YANDEX", score: 19, daysAgo: 2 },
    ],
  },
];

async function seedTracks() {
  const rows = [
    ...spotifyTracks.map((track) => ({ ...track, category: "SPOTIFY" as const })),
    ...yandexTracks.map((track) => ({ ...track, category: "YANDEX" as const })),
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
            lastUpdated: now,
          },
        }),
      ),
    );
  }

  return rows.length;
}

async function seedUsers() {
  for (const demo of demoUsers) {
    const password = await bcrypt.hash(demo.password, 12);
    const user = await prisma.user.upsert({
      where: { email: demo.email },
      create: {
        email: demo.email,
        name: demo.name,
        password,
      },
      update: {
        name: demo.name,
      },
    });

    const existing = await prisma.score.count({ where: { userId: user.id } });
    if (existing === 0) {
      await Promise.all(
        demo.scores.map((score) =>
          prisma.score.create({
            data: {
              userId: user.id,
              category: score.category,
              score: score.score,
              date: new Date(Date.now() - score.daysAgo * 24 * 60 * 60 * 1000),
            },
          }),
        ),
      );
    }
  }
}

async function main() {
  const tracks = await seedTracks();
  await seedUsers();

  const [spotify, yandex, users] = await Promise.all([
    prisma.track.count({ where: { category: "SPOTIFY" } }),
    prisma.track.count({ where: { category: "YANDEX" } }),
    prisma.user.count(),
  ]);

  console.log(`Seeded ${tracks} track rows (Spotify: ${spotify}, Yandex: ${yandex}).`);
  console.log(`Users: ${users}. Demo login: demo@higherlower.app / demo12345`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
