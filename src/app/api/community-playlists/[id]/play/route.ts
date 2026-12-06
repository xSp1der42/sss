import { NextResponse } from "next/server";

import { playlistReputation } from "@/lib/community-playlists";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const playlist = await prisma.communityPlaylist.findUnique({
    where: { id: params.id },
    select: { id: true, isPublic: true },
  });
  if (!playlist) {
    return NextResponse.json({ error: "Плейлист не найден" }, { status: 404 });
  }
  if (!playlist.isPublic) {
    return NextResponse.json({ error: "Плейлист приватный" }, { status: 403 });
  }

  const updated = await prisma.communityPlaylist.update({
    where: { id: params.id },
    data: { playCount: { increment: 1 } },
    select: {
      playCount: true,
      _count: { select: { saves: true, likes: true } },
    },
  });

  const stats = {
    saves: updated._count.saves,
    likes: updated._count.likes,
    plays: updated.playCount,
  };

  return NextResponse.json({
    ...stats,
    reputation: playlistReputation(stats),
  });
}
