import { NextResponse } from "next/server";

import { artistToPublic, findArtistEntities } from "@/lib/artists";
import { prisma } from "@/lib/prisma";
import { verifyRoundToken } from "@/lib/round-token";
import { guessSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const parsed = guessSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Некорректный раунд" }, { status: 400 });
  }

  const payload = verifyRoundToken(parsed.data.roundId);
  if (!payload) {
    return NextResponse.json(
      { error: "Раунд истёк. Начните новый." },
      { status: 400 },
    );
  }

  if (payload.kind === "ARTISTS") {
    const artists = await findArtistEntities(payload.category, [
      payload.leftId,
      payload.rightId,
    ]);
    const left = artists.find((artist) => artist.name === payload.leftId);
    const right = artists.find((artist) => artist.name === payload.rightId);

    if (!left || !right) {
      return NextResponse.json({ error: "Раунд больше не доступен" }, { status: 409 });
    }

    const leftStreams = left.value;
    const actual = right.value;
    const answer = actual >= leftStreams ? "HIGHER" : "LOWER";
    const correct = actual === leftStreams || parsed.data.guess === answer;

    return NextResponse.json({
      correct,
      actual,
      leftStreams,
      answer,
      right: {
        ...artistToPublic(right),
        streams: actual,
      },
    });
  }

  const tracks = await prisma.track.findMany({
    where: { id: { in: [payload.leftId, payload.rightId] } },
    select: {
      id: true,
      title: true,
      artist: true,
      coverUrl: true,
      category: true,
      platformId: true,
      artistPlatformId: true,
      currentStreams: true,
    },
  });

  const left = tracks.find((track) => track.id === payload.leftId);
  const right = tracks.find((track) => track.id === payload.rightId);

  if (!left || !right) {
    return NextResponse.json({ error: "Раунд больше не доступен" }, { status: 409 });
  }

  // Playlist rounds may pair two platforms when the playlist has no
  // same-platform pair; the signed token records the expected categories.
  const rightCategory = payload.rightCategory ?? payload.category;
  const categoryMismatch =
    left.category !== payload.category ||
    (payload.playlist
      ? right.category !== rightCategory
      : right.category !== payload.category);

  if (categoryMismatch) {
    return NextResponse.json({ error: "Раунд больше не доступен" }, { status: 409 });
  }

  const leftStreams = Number(left.currentStreams);
  const actual = Number(right.currentStreams);
  const answer = actual >= leftStreams ? "HIGHER" : "LOWER";
  const correct = actual === leftStreams || parsed.data.guess === answer;

  return NextResponse.json({
    correct,
    actual,
    leftStreams,
    answer,
    right: {
      id: right.id,
      title: right.title,
      artist: right.artist,
      coverUrl: right.coverUrl,
      category: right.category,
      platformId: right.platformId,
      artistPlatformId: right.artistPlatformId,
      streams: actual,
      kind: "TRACK",
    },
  });
}
