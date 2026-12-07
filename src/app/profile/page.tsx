import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

import { authOptions } from "@/lib/auth";
import { playlistReputation } from "@/lib/community-playlists";
import { prisma } from "@/lib/prisma";
import { ProfileDashboard } from "@/components/profile/profile-dashboard";

export const metadata: Metadata = {
  title: "Профиль — БОЛЬШЕ / МЕНЬШЕ",
};

export const dynamic = "force-dynamic";

type PlaylistRow = {
  id: string;
  name: string;
  description: string;
  trackIds: string[];
  trackCount: number;
  coverUrl: string | null;
  mode: string;
  rounds: number;
  lives: number;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  owner: { id: string; name: string; avatar: string | null };
  saves: number;
  likes: number;
  plays: number;
  reputation: number;
  savedByMe: boolean;
  likedByMe: boolean;
};

function mapPlaylist(p: any): PlaylistRow {
  const saves = p._count?.saves ?? 0;
  const likes = p._count?.likes ?? 0;
  const plays = p.playCount ?? 0;
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    trackIds: JSON.parse(p.trackIds) as string[],
    trackCount: p.trackCount,
    coverUrl: p.coverUrl,
    mode: p.mode,
    rounds: p.rounds,
    lives: p.lives,
    isPublic: p.isPublic,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    owner: p.owner,
    saves,
    likes,
    plays,
    reputation: playlistReputation({ saves, likes, plays }),
    savedByMe: Array.isArray(p.saves) && p.saves.length > 0,
    likedByMe: Array.isArray(p.likes) && p.likes.length > 0,
  };
}

export default async function ProfilePage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/profile");
  }

  const userId = session.user.id;

  const [user, scores, createdRaw, savedRaw, likedRaw, friends, comments] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          avatar: true,
          bio: true,
          createdAt: true,
        },
      }),
      prisma.score.findMany({
        where: { userId },
        orderBy: { date: "desc" },
        take: 100,
      }),
      prisma.communityPlaylist.findMany({
        where: { ownerId: userId },
        include: {
          owner: { select: { id: true, name: true, avatar: true } },
          _count: { select: { saves: true, likes: true } },
          likes: { where: { userId }, select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.communityPlaylist.findMany({
        where: { isPublic: true, saves: { some: { userId } } },
        include: {
          owner: { select: { id: true, name: true, avatar: true } },
          _count: { select: { saves: true, likes: true } },
          saves: { where: { userId }, select: { id: true } },
          likes: { where: { userId }, select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.communityPlaylist.findMany({
        where: { isPublic: true, likes: { some: { userId } } },
        include: {
          owner: { select: { id: true, name: true, avatar: true } },
          _count: { select: { saves: true, likes: true } },
          saves: { where: { userId }, select: { id: true } },
          likes: { where: { userId }, select: { id: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      (async () => {
        const [accepted, incoming, outgoing] = await Promise.all([
          prisma.friendship.findMany({
            where: {
              status: "ACCEPTED",
              OR: [{ requesterId: userId }, { addresseeId: userId }],
            },
            include: {
              requester: { select: { id: true, name: true, avatar: true } },
              addressee: { select: { id: true, name: true, avatar: true } },
            },
            orderBy: { updatedAt: "desc" },
          }),
          prisma.friendship.findMany({
            where: { addresseeId: userId, status: "PENDING" },
            include: {
              requester: { select: { id: true, name: true, avatar: true } },
            },
            orderBy: { createdAt: "desc" },
          }),
          prisma.friendship.findMany({
            where: { requesterId: userId, status: "PENDING" },
            include: {
              addressee: { select: { id: true, name: true, avatar: true } },
            },
            orderBy: { createdAt: "desc" },
          }),
        ]);
        return {
          accepted: accepted.map((item) => ({
            id: item.id,
            friend:
              item.requesterId === userId ? item.addressee : item.requester,
            createdAt: item.createdAt.toISOString(),
          })),
          incoming: incoming.map((item) => ({
            id: item.id,
            user: item.requester,
            createdAt: item.createdAt.toISOString(),
          })),
          outgoing: outgoing.map((item) => ({
            id: item.id,
            user: item.addressee,
            createdAt: item.createdAt.toISOString(),
          })),
        };
      })(),
      prisma.profileComment.findMany({
        where: { profileId: userId },
        include: {
          author: { select: { id: true, name: true, avatar: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
    ]);

  if (!user) {
    redirect("/login?callbackUrl=/profile");
  }

  const createdPlaylists = createdRaw.map(mapPlaylist);
  const savedPlaylists = savedRaw.map(mapPlaylist);
  const likedPlaylists = likedRaw.map(mapPlaylist);

  const commentRows = comments.map((c) => ({
    id: c.id,
    body: c.body,
    createdAt: c.createdAt.toISOString(),
    author: c.author,
  }));

  const scoreRows = scores.map((s) => ({
    id: s.id,
    category: s.category,
    kind: s.kind,
    mode: s.mode,
    rounds: s.rounds,
    lives: s.lives,
    score: s.score,
    date: s.date.toISOString(),
  }));

  return (
    <div className="shell pb-16 pt-6 sm:pb-14 sm:pt-8">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 py-1 text-[12px] font-bold uppercase tracking-wider text-white/45 hover:text-white"
      >
        ← На главную
      </Link>
      <ProfileDashboard
        userId={userId}
        user={{
          id: user.id,
          name: user.name,
          username: user.username,
          email: user.email,
          avatar: user.avatar,
          bio: user.bio,
          createdAt: user.createdAt.toISOString(),
        }}
        scores={scoreRows}
        createdPlaylists={createdPlaylists}
        savedPlaylists={savedPlaylists}
        likedPlaylists={likedPlaylists}
        friends={friends}
        comments={commentRows}
      />
    </div>
  );
}