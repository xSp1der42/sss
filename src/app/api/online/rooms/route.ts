import { NextResponse } from "next/server";

import { currentUser } from "@/lib/api-auth";
import { getRoom, createRoom } from "@/lib/online-room-store";
import type { OnlineRoomConfig } from "@/lib/online-room-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeRoomCode(): string {
  let code = "";
  for (let i = 0; i < 5; i += 1) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  if (getRoom(code)) return makeRoomCode();
  return code;
}

export async function POST(request: Request) {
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

  const data = body as {
    playerId?: string;
    config?: Partial<OnlineRoomConfig>;
  };

  const playerId = typeof data.playerId === "string" ? data.playerId.trim() : "";
  if (playerId.length < 8) {
    return NextResponse.json({ error: "Нет идентификатора игрока" }, { status: 400 });
  }

  const config: OnlineRoomConfig = {
    feed:
      data.config?.feed === "SPOTIFY" ||
      data.config?.feed === "YANDEX" ||
      data.config?.feed === "MIX"
        ? data.config.feed
        : "MIX",
    kind: data.config?.kind === "ARTISTS" ? "ARTISTS" : "TRACKS",
    mode: data.config?.mode === "MARATHON" ? "MARATHON" : "SURVIVAL",
    rounds:
      typeof data.config?.rounds === "number" && [10, 50, 100].includes(data.config.rounds)
        ? data.config.rounds
        : 10,
    lives:
      typeof data.config?.lives === "number" && [1, 3, 5].includes(data.config.lives)
        ? data.config.lives
        : 3,
    roundTime:
      typeof data.config?.roundTime === "number" &&
      [5, 10, 15, 20, 30].includes(data.config.roundTime)
        ? data.config.roundTime
        : 15,
    playlistIds: Array.isArray(data.config?.playlistIds)
      ? data.config!.playlistIds.filter((id) => typeof id === "string").slice(0, 100)
      : [],
  };

  const code = makeRoomCode();
  const room = createRoom(code, playerId, user.name ?? "Игрок", config);

  return NextResponse.json({ room, playerId }, { status: 201 });
}
