import { randomUUID } from "node:crypto";

import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import {
  playlistReputation,
  type CommunityPlaylistStats,
} from "@/lib/community-playlists";
import { prisma } from "@/lib/prisma";
import { publishPlaylistSchema } from "@/lib/validation";
import { getCatalogTracksByIds } from "@/lib/track-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  const url = new URL(request.url);
  const owner = url.searchParams.get("owner");
  const saved = url.searchParams.get("saved") === "1";
  const liked = url.searchParams.get("liked") === "1";
  const limit = Math.min(60, Math.max(1, Number(url.searchParams.get("limit") ?? 30)));

  const isOwnerView = !!owner && owner === userId;
  let where: Record<string, unknown> = isOwnerView
    ? { ownerId: owner }
    : { isPublic: true };
  if (owner && !isOwnerView) where = { ...where, ownerId: owner };
  if (saved && userId) {
    where = {
      ...where,
      saves: { some: { userId } },
    };
  }
  if (liked && userId) {
    where = {
      ...where,
      likes: { some: { userId } },
    };
  }

  const playlists = await prisma.communityPlaylist.findMany({
    where,
    include: {
      owner: { select: { id: true, username: true, avatar: true } },
      _count: { select: { saves: true, likes: true } },
      saves: userId
        ? { where: { userId }, select: { id: true } }
        : false,
      likes: userId
        ? { where: { userId }, select: { id: true } }
        : false,
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return NextResponse.json({
    playlists: playlists.map((playlist) => {
      const stats: CommunityPlaylistStats = {
        saves: playlist._count.saves,
        likes: playlist._count.likes,
        plays: playlist.playCount,
      };
      return {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        trackIds: JSON.parse(playlist.trackIds) as string[],
        trackCount: playlist.trackCount,
        coverUrl: playlist.coverUrl,
        mode: playlist.mode,
        rounds: playlist.rounds,
        lives: playlist.lives,
        isPublic: playlist.isPublic,
        createdAt: playlist.createdAt.toISOString(),
        updatedAt: playlist.updatedAt.toISOString(),
        owner: playlist.owner,
        saves: stats.saves,
        likes: stats.likes,
        plays: stats.plays,
        reputation: playlistReputation(stats),
        savedByMe: Array.isArray(playlist.saves) && playlist.saves.length > 0,
        likedByMe: Array.isArray(playlist.likes) && playlist.likes.length > 0,
      };
    }),
  });
}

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

  const parsed = publishPlaylistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Проверьте плейлист" },
      { status: 400 },
    );
  }

  const { name, description, sourceId, trackIds, mode, rounds, lives, isPublic } = parsed.data;
  const tracks = await getCatalogTracksByIds(trackIds);
  if (tracks.length < 2) {
    return NextResponse.json({ error: "Нужны доступные треки каталога" }, { status: 400 });
  }

  const resolvedIds = tracks.map((track) => track.id);
  const coverUrl = tracks[0]?.coverUrl ?? null;

  const existing = sourceId
    ? await prisma.communityPlaylist.findUnique({
        where: { ownerId_sourceId: { ownerId: session.user.id, sourceId } },
      })
    : null;

  const playlist = existing
    ? await prisma.communityPlaylist.update({
        where: { id: existing.id },
        data: {
          name,
          description,
          trackIds: JSON.stringify(resolvedIds),
          trackCount: resolvedIds.length,
          coverUrl,
          mode,
          rounds,
          lives,
          isPublic,
        },
        include: {
          owner: { select: { id: true, username: true, avatar: true } },
          _count: { select: { saves: true } },
        },
      })
    : await prisma.communityPlaylist.create({
        data: {
          ownerId: session.user.id,
          sourceId: sourceId ?? randomUUID(),
          name,
          description,
          trackIds: JSON.stringify(resolvedIds),
          trackCount: resolvedIds.length,
          coverUrl,
          mode,
          rounds,
          lives,
          isPublic,
        },
        include: {
          owner: { select: { id: true, username: true, avatar: true } },
          _count: { select: { saves: true } },
        },
      });

  return NextResponse.json(
    {
      playlist: {
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        trackIds: resolvedIds,
        trackCount: playlist.trackCount,
        coverUrl: playlist.coverUrl,
        mode: playlist.mode,
        rounds: playlist.rounds,
        lives: playlist.lives,
        isPublic: playlist.isPublic,
        owner: playlist.owner,
        saves: playlist._count.saves,
        likes: 0,
        plays: playlist.playCount,
        reputation: playlistReputation({
          saves: playlist._count.saves,
          likes: 0,
          plays: playlist.playCount,
        }),
        savedByMe: false,
        likedByMe: false,
      },
    },
    { status: existing ? 200 : 201 },
  );
}