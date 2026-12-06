import { PrismaClient } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();

  const rows = await prisma.track.groupBy({ by: ["category"], _count: true });
  console.log("by category", rows);

  const unsplash = await prisma.track.count({
    where: { coverUrl: { contains: "images.unsplash.com" } },
  });
  const yandex = await prisma.track.count({
    where: { coverUrl: { contains: "avatars.yandex.net" } },
  });
  const cdn = await prisma.track.count({
    where: { coverUrl: { contains: "spotifycdn" } },
  });
  console.log({ unsplash, yandex, cdn });

  const fallbackSample = await prisma.track.findMany({
    where: { category: "SPOTIFY", coverUrl: { contains: "images.unsplash.com" } },
    select: { title: true, artist: true, coverUrl: true },
    take: 3,
  });
  console.log("fallback sample", fallbackSample);

  const realSample = await prisma.track.findMany({
    where: { category: "SPOTIFY", coverUrl: { contains: "avatars.yandex.net" } },
    select: { title: true, artist: true, coverUrl: true },
    take: 2,
  });
  console.log("real sample", realSample);

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
