import type { GameFeed } from "@/lib/game-config";
import { prisma } from "@/lib/prisma";
import type { LeaderboardRow } from "@/lib/types";

export type LeaderboardEntry = LeaderboardRow & {
  rank: number;
  games: number;
};

export type LeaderboardResult = {
  rows: LeaderboardEntry[];
  currentUser: LeaderboardEntry | null;
  totalPlayers: number;
};

type BestRow = {
  userId: string;
  score: number;
  date: Date;
  games: number;
};

async function getBestRows(category: GameFeed): Promise<BestRow[]> {
  const grouped = await prisma.score.groupBy({
    by: ["userId"],
    where: { category },
    _max: { score: true },
    _count: { _all: true },
  });

  if (grouped.length === 0) return [];

  const scoreRows = await prisma.score.findMany({
    where: {
      category,
      userId: { in: grouped.map((group) => group.userId) },
    },
    select: { userId: true, score: true, date: true },
    orderBy: [{ score: "desc" }, { date: "asc" }],
  });

  const firstDate = new Map<string, Date>();
  for (const row of scoreRows) {
    if (!firstDate.has(row.userId)) firstDate.set(row.userId, row.date);
  }

  return grouped
    .map((group) => ({
      userId: group.userId,
      score: group._max.score ?? 0,
      games: group._count._all,
      date: firstDate.get(group.userId) ?? new Date(0),
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.date.getTime() - b.date.getTime() ||
        a.userId.localeCompare(b.userId),
    );
}

function rankRows(rows: BestRow[]): Array<BestRow & { rank: number }> {
  let rank = 0;
  let previousScore: number | null = null;
  return rows.map((row, index) => {
    if (row.score !== previousScore) {
      rank = index + 1;
      previousScore = row.score;
    }
    return { ...row, rank };
  });
}

/**
 * Returns the top players for a category ranked by their best streak.
 * Equal scores share the same place (standard competition ranking).
 */
export async function getLeaderboard(
  category: GameFeed,
  userId?: string,
  limit = 10,
): Promise<LeaderboardResult> {
  const ranked = rankRows(await getBestRows(category));
  const top = ranked.slice(0, limit);
  const current = userId ? ranked.find((row) => row.userId === userId) ?? null : null;

  const ids = new Set(top.map((row) => row.userId));
  if (current) ids.add(current.userId);

  const users =
    ids.size > 0
      ? await prisma.user.findMany({
          where: { id: { in: [...ids] } },
          select: { id: true, name: true, avatar: true },
        })
      : [];

  const userMap = new Map(users.map((user) => [user.id, user]));
  const toEntry = (row: BestRow & { rank: number }): LeaderboardEntry => {
    const user = userMap.get(row.userId);
    return {
      userId: row.userId,
      name: user?.name ?? "Игрок",
      avatar: user?.avatar ?? null,
      score: row.score,
      date: row.date.toISOString(),
      rank: row.rank,
      games: row.games,
    };
  };

  return {
    rows: top.map(toEntry),
    currentUser: current ? toEntry(current) : null,
    totalPlayers: ranked.length,
  };
}
