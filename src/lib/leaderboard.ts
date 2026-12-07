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
  // MongoDB does not support `groupBy`, so aggregate in memory. Rows are sorted
  // best-score-first, which makes the first hit per user their best result.
  const scoreRows = await prisma.score.findMany({
    where: { category },
    select: { userId: true, score: true, date: true },
    orderBy: [{ score: "desc" }, { date: "asc" }],
  });

  if (scoreRows.length === 0) return [];

  const best = new Map<string, BestRow>();
  for (const row of scoreRows) {
    const existing = best.get(row.userId);
    if (existing) {
      existing.games += 1;
    } else {
      best.set(row.userId, {
        userId: row.userId,
        score: row.score,
        date: row.date,
        games: 1,
      });
    }
  }

  return [...best.values()].sort(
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
          select: { id: true, name: true, username: true, avatar: true },
        })
      : [];

  const userMap = new Map(users.map((user) => [user.id, user]));
  const toEntry = (row: BestRow & { rank: number }): LeaderboardEntry => {
    const user = userMap.get(row.userId);
    return {
      userId: row.userId,
      name: user?.name ?? "Игрок",
      username: user?.username ?? "player",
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
