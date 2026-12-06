import { NextResponse } from "next/server";

import { joinRoom } from "@/lib/online-room-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { code: string } },
) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }
  const data = body as { playerId?: string; name?: string };
  const playerId = typeof data.playerId === "string" ? data.playerId.trim() : "";
  if (playerId.length < 8) {
    return NextResponse.json({ error: "Нет идентификатора игрока" }, { status: 400 });
  }

  const result = joinRoom(params.code, playerId, data.name?.trim() || "");
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ room: result.room, playerId });
}
