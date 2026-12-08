import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { playlistReputation } from "@/lib/community-playlists";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });
  }
  const userId = session.user.id;

  const playlist = await prisma.communityPlaylist.findUnique({
    where: { id: params.id },
    select: { id: true, ownerId: true, isPublic: true },
  });
  if (!playlist) {
    return NextResponse.json({ error: "Плейлист не найден" }, { status: 404 });
  }
  if (playlist.ownerId !== userId) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const data = body as { isPublic?: unknown };
  if (typeof data.isPublic !== "boolean") {
    return NextResponse.json({ error: "Укажите видимость" }, { status: 400 });
  }

  const updated = await prisma.communityPlaylist.update({
    where: { id: params.id },
    data: { isPublic: data.isPublic },
    include: {
      owner: { select: { id: true, username: true, avatar: true } },
      _count: { select: { saves: true, likes: true } },
    },
  });

  const stats = {
    saves: updated._count.saves,
    likes: updated._count.likes,
    plays: updated.playCount,
  };

  return NextResponse.json({
    playlist: {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      trackIds: JSON.parse(updated.trackIds) as string[],
      trackCount: updated.trackCount,
      coverUrl: updated.coverUrl,
      mode: updated.mode,
      rounds: updated.rounds,
      lives: updated.lives,
      isPublic: updated.isPublic,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
      owner: updated.owner,
      saves: stats.saves,
      likes: stats.likes,
      plays: stats.plays,
      reputation: playlistReputation(stats),
      savedByMe: false,
      likedByMe: false,
    },
  });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });
  }
  const userId = session.user.id;

  const playlist = await prisma.communityPlaylist.findUnique({
    where: { id: params.id },
    select: { ownerId: true },
  });
  if (!playlist) {
    return NextResponse.json({ error: "Плейлист не найден" }, { status: 404 });
  }
  if (playlist.ownerId !== userId) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  await prisma.communityPlaylist.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}