import { NextResponse } from "next/server";

import { currentUser } from "@/lib/api-auth";
import { getRoom } from "@/lib/online-room-store";
import { generateOnlineRound } from "@/lib/online-round";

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
  const data = body as { hostId?: string };
  const room = getRoom(params.code);
  if (!room) {
    return NextResponse.json({ error: "Комната не найдена" }, { status: 404 });
  }
  if (data.hostId !== room.hostId) {
    return NextResponse.json({ error: "Только хост может начать игру" }, { status: 403 });
  }
  if (room.status !== "lobby") {
    return NextResponse.json({ error: "Игра уже началась" }, { status: 400 });
  }
  if (room.players.length < 2) {
    return NextResponse.json({ error: "Нужен хотя бы один соперник" }, { status: 400 });
  }

  const origin = new URL(request.url).origin;
  const now = Date.now();
  try {
    const roundData = (await generateOnlineRound(origin, room, [])) as {
      roundId: string;
      sourceCategory?: string;
      left: {
        id: string;
        title: string;
        artist: string;
        coverUrl: string;
        category: string;
        platformId?: string | null;
        artistPlatformId?: string | null;
        streams: number;
      };
      right: {
        id: string;
        title: string;
        artist: string;
        coverUrl: string;
        category: string;
        platformId?: string | null;
        artistPlatformId?: string | null;
      };
    };

    room.roundNumber = 1;
    room.currentRound = {
      index: 1,
      roundId: roundData.roundId,
      category:
        (roundData.sourceCategory as "SPOTIFY" | "YANDEX") ??
        (roundData.left.category as "SPOTIFY" | "YANDEX"),
      left: {
        id: roundData.left.id,
        title: roundData.left.title,
        artist: roundData.left.artist,
        coverUrl: roundData.left.coverUrl,
        category: roundData.left.category as "SPOTIFY" | "YANDEX",
        platformId: roundData.left.platformId ?? null,
        artistPlatformId: roundData.left.artistPlatformId ?? null,
        streams: roundData.left.streams,
      },
      right: {
        id: roundData.right.id,
        title: roundData.right.title,
        artist: roundData.right.artist,
        coverUrl: roundData.right.coverUrl,
        category: roundData.right.category as "SPOTIFY" | "YANDEX",
        platformId: roundData.right.platformId ?? null,
        artistPlatformId: roundData.right.artistPlatformId ?? null,
      },
      startedAt: now,
      endsAt: now + room.roundTime * 1000,
    };
    room.roundResult = null;
    room.revealEndsAt = null;
    room.seenIds = [roundData.left.id, roundData.right.id];
    for (const player of room.players) {
      player.answered = false;
      player.guess = undefined;
      player.correct = undefined;
      player.score = 0;
    }
    room.status = "playing";
    room.updatedAt = now;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Не удалось начать игру" },
      { status: 409 },
    );
  }

  return NextResponse.json({ room });
}
