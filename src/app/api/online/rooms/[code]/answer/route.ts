import { NextResponse } from "next/server";

import { currentUser } from "@/lib/api-auth";
import { getRoom, submitAnswer } from "@/lib/online-room-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { code: string } },
) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }
  const data = body as { playerId?: string; guess?: string };
  const playerId = typeof data.playerId === "string" ? data.playerId.trim() : "";
  if (playerId.length < 8) {
    return NextResponse.json({ error: "Нет идентификатора игрока" }, { status: 400 });
  }
  if (data.guess !== "HIGHER" && data.guess !== "LOWER") {
    return NextResponse.json({ error: "Некорректный ответ" }, { status: 400 });
  }

  const room = submitAnswer(params.code, playerId, data.guess as "HIGHER" | "LOWER");
  if (!room) {
    return NextResponse.json({ error: "Комната не найдена" }, { status: 404 });
  }
  return NextResponse.json({ room });
}
