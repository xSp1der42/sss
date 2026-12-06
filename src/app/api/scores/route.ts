import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { scoreSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const parsed = scoreSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Некорректный результат" }, { status: 400 });
  }

  const { category, score, kind, mode, rounds, lives } = parsed.data;

  await prisma.score.create({
    data: {
      userId: session.user.id,
      category,
      kind: kind ?? null,
      mode: mode ?? null,
      rounds: rounds ?? null,
      lives: lives ?? null,
      score,
    },
  });

  const [best, games] = await Promise.all([
    prisma.score.aggregate({
      where: { userId: session.user.id, category },
      _max: { score: true },
    }),
    prisma.score.count({
      where: { userId: session.user.id, category },
    }),
  ]);

  return NextResponse.json({
    saved: true,
    best: best._max.score ?? score,
    games,
  });
}