import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { playlistReputation } from "@/lib/community-playlists";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function playlistStats(playlistId: string) {
  const playlist = await prisma.communityPlaylist.findUnique({
    where: { id: playlistId },
    select: {
      playCount: true,
      _count: { select: { saves: true, likes: true } },
    },
  });
  if (!playlist) return null;

  const stats = {
    saves: playlist._count.saves,
    likes: playlist._count.likes,
    plays: playlist.playCount,
  };
  return { ...stats, reputation: playlistReputation(stats) };
}

export async function POST(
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
    select: { id: true, isPublic: true, ownerId: true },
  });
  if (!playlist) {
    return NextResponse.json({ error: "Плейлист не найден" }, { status: 404 });
  }
  if (!playlist.isPublic && playlist.ownerId !== userId) {
    return NextResponse.json({ error: "Нет доступа" }, { status: 403 });
  }

  await prisma.playlistSave.upsert({
    where: { userId_playlistId: { userId, playlistId: params.id } },
    create: { userId, playlistId: params.id },
    update: {},
  });

  const saves = await prisma.playlistSave.count({ where: { playlistId: params.id } });
  const stats = await playlistStats(params.id);
  return NextResponse.json({ saved: true, saves, ...stats });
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

  await prisma.playlistSave.deleteMany({
    where: { userId, playlistId: params.id },
  });

  const saves = await prisma.playlistSave.count({ where: { playlistId: params.id } });
  const stats = await playlistStats(params.id);
  return NextResponse.json({ saved: false, saves, ...stats });
}