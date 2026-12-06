import type { Metadata } from "next";
import { getServerSession } from "next-auth";

import { HomeInteractive } from "@/components/home-interactive";
import { authOptions } from "@/lib/auth";
import type { Category } from "@/lib/categories";
import {
  dailyCategory,
  dailySeed,
  formatDayKey,
  getDayKey,
} from "@/lib/daily";
import { getLeaderboard } from "@/lib/leaderboard";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "БОЛЬШЕ / МЕНЬШЕ — музыкальная игра",
  description:
    "Угадайте, где больше стримов, слушателей и просмотров на живых данных.",
};

export const dynamic = "force-dynamic";

type DailyTrack = {
  title: string;
  artist: string;
  coverUrl: string;
};

async function pickDailyTrack(
  category: Category,
  dayKey: string,
): Promise<DailyTrack | null> {
  const total = await prisma.track.count({ where: { category } });
  if (total === 0) return null;

  const skip = dailySeed(dayKey, category) % total;
  const track = await prisma.track.findFirst({
    where: { category },
    select: { title: true, artist: true, coverUrl: true },
    skip,
  });

  return track ?? null;
}

function currentDayStreak(playedDays: Set<string>, dayKey: string): number {
  const cursor = new Date(`${dayKey}T00:00:00.000Z`);
  if (!playedDays.has(dayKey)) cursor.setUTCDate(cursor.getUTCDate() - 1);

  let streak = 0;
  while (playedDays.has(getDayKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export default async function HomePage() {
  const dayKey = getDayKey();
  const daily = dailyCategory(dayKey);
  const dailyTitle = daily === "SPOTIFY" ? "Стримы трека" : "Слушатели артистов";
  const dailyHint =
    daily === "SPOTIFY"
      ? "Сможешь угадать, где больше прослушиваний?"
      : "Сможешь угадать, где больше слушателей?";

  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  const [dailyTrack, board, scores, activeToday] = await Promise.all([
    pickDailyTrack(daily, dayKey),
    getLeaderboard("SPOTIFY", userId, 4),
    userId
      ? prisma.score.findMany({
          where: { userId },
          orderBy: { date: "desc" },
          select: { score: true, date: true },
        })
      : Promise.resolve([]),
    prisma.score.findMany({
      where: { date: { gte: new Date(`${dayKey}T00:00:00.000Z`) } },
      select: { userId: true },
    }),
  ]);

  const bestScore = scores.reduce((max, score) => Math.max(max, score.score), 0);
  const gamesPlayed = scores.length;
  const playedDays = new Set(scores.map((score) => getDayKey(score.date)));
  const streak = currentDayStreak(playedDays, dayKey);
  const playersToday = new Set(activeToday.map((row) => row.userId)).size;

  return (
    <HomeInteractive
      dayKey={dayKey}
      dailyFormattedDate={formatDayKey(dayKey)}
      dailyCategory={daily}
      dailyTitle={dailyTitle}
      dailyHint={dailyHint}
      dailyTrack={dailyTrack}
      playersToday={playersToday}
      userId={userId}
      bestScore={bestScore}
      streak={streak}
      gamesPlayed={gamesPlayed}
      topRows={board.rows}
    />
  );
}
