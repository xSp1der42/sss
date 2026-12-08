import { NextResponse } from "next/server";

import { currentUser } from "@/lib/api-auth";
import {
  getRoom,
  updateRoomConfig,
} from "@/lib/online-room-store";
import type { OnlineRoomConfig } from "@/lib/online-room-store";
import { generateOnlineRound } from "@/lib/online-round";
import type { GuessDirection } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function originOf(request: Request): string {
  return new URL(request.url).origin;
}

export async function GET(
  request: Request,
  { params }: { params: { code: string } },
) {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });
  }

  const room = getRoom(params.code);
  if (!room) {
    return NextResponse.json({ error: "Комната не найдена" }, { status: 404 });
  }

  const origin = originOf(request);
  const now = Date.now();

  // Finalize playing round when everyone answered or timer expired.
  if (room.status === "playing" && room.currentRound) {
    const allAnswered =
      room.players.length > 0 && room.players.every((player) => player.answered);
    const expired = now >= room.currentRound.endsAt;
    if (allAnswered || expired) {
      // get actual right streams via a dummy guess
      let actual = 0;
      let leftStreams = room.currentRound.left.streams;
      try {
        const guessRes = await fetch(`${origin}/api/game/guess`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ roundId: room.currentRound.roundId, guess: "HIGHER" }),
          cache: "no-store",
        });
        const guessData = (await guessRes.json()) as {
          actual?: number;
          leftStreams?: number;
          answer?: GuessDirection;
        };
        if (typeof guessData.actual === "number") actual = guessData.actual;
        if (typeof guessData.leftStreams === "number") leftStreams = guessData.leftStreams;
      } catch {
        // fallback: leave actual 0
      }
      const answer: GuessDirection = actual >= leftStreams ? "HIGHER" : "LOWER";
      const playersResult = room.players.map((player) => {
        const correct =
          !!player.guess &&
          (player.guess === answer || actual === leftStreams);
        return {
          id: player.id,
          name: player.name,
          guess: player.guess,
          correct,
        };
      });

      // update scores
      for (const player of room.players) {
        const pr = playersResult.find((item) => item.id === player.id);
        if (pr?.correct) player.score += 1;
        player.correct = pr?.correct;
      }

      room.roundResult = {
        leftStreams,
        rightStreams: actual,
        answer,
        players: playersResult,
      };
      room.status = "reveal";
      room.revealEndsAt = now + 4000;
      room.updatedAt = now;
    }
  }

  // Auto-advance after reveal.
  if (room.status === "reveal" && room.revealEndsAt && now >= room.revealEndsAt) {
    const isUnlimited = room.totalRounds === null;
    const finished = !isUnlimited && room.roundNumber >= (room.totalRounds ?? 0);
    if (finished) {
      room.status = "finished";
      room.updatedAt = now;
    } else {
      // generate next round
      const exclude = [...room.seenIds];
      if (room.currentRound) {
        exclude.push(room.currentRound.left.id, room.currentRound.right.id);
      }
      try {
        const data = (await generateOnlineRound(origin, room, exclude)) as {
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

        room.roundNumber += 1;
        room.currentRound = {
          index: room.roundNumber,
          roundId: data.roundId,
          category: (data.sourceCategory as "SPOTIFY" | "YANDEX") ?? (data.left.category as "SPOTIFY" | "YANDEX"),
          left: {
            id: data.left.id,
            title: data.left.title,
            artist: data.left.artist,
            coverUrl: data.left.coverUrl,
            category: data.left.category as "SPOTIFY" | "YANDEX",
            platformId: data.left.platformId ?? null,
            artistPlatformId: data.left.artistPlatformId ?? null,
            streams: data.left.streams,
          },
          right: {
            id: data.right.id,
            title: data.right.title,
            artist: data.right.artist,
            coverUrl: data.right.coverUrl,
            category: data.right.category as "SPOTIFY" | "YANDEX",
            platformId: data.right.platformId ?? null,
            artistPlatformId: data.right.artistPlatformId ?? null,
          },
          startedAt: now,
          endsAt: now + room.roundTime * 1000,
        };
        room.roundResult = null;
        room.revealEndsAt = null;
        room.seenIds = [...new Set([...room.seenIds, data.left.id, data.right.id])];
        for (const player of room.players) {
          player.answered = false;
          player.guess = undefined;
          player.correct = undefined;
        }
        room.status = "playing";
        room.updatedAt = now;
      } catch {
        room.status = "finished";
        room.updatedAt = now;
      }
    }
  }

  return NextResponse.json({ room });
}

export async function PATCH(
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
  const data = body as { hostId?: string; config?: Partial<OnlineRoomConfig> };
  if (typeof data.hostId !== "string") {
    return NextResponse.json({ error: "Нет hostId" }, { status: 400 });
  }

  // Rebuild config fully with defaults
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

  const room = updateRoomConfig(params.code, data.hostId, config);
  if (!room) {
    return NextResponse.json({ error: "Не удалось обновить настройки" }, { status: 400 });
  }
  return NextResponse.json({ room });
}
