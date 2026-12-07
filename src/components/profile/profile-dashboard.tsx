"use client";

import {
  Award,
  Check,
  Crown,
  Flame,
  Gamepad2,
  Globe,
  Heart,
  ListMusic,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  Plus,
  Settings,
  Sparkles,
  Star,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import clsx from "clsx";

import { formatNumber, initials } from "@/lib/format";
import { communityPlaylistPlayHref } from "@/lib/community-playlists";
import { ProfileSettings } from "@/components/profile/profile-settings";
import {
  createPlaylist,
  upsertPlaylist,
  type Playlist,
  type PlaylistTrack,
} from "@/lib/playlists";

type User = {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar: string | null;
  bio: string | null;
  createdAt: string;
};

type Score = {
  id: string;
  category: string;
  kind: string | null;
  mode: string | null;
  rounds: number | null;
  lives: number | null;
  score: number;
  date: string;
};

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

type FriendUser = { id: string; name: string; avatar: string | null };

type FriendsData = {
  accepted: { id: string; friend: FriendUser; createdAt: string }[];
  incoming: { id: string; user: FriendUser; createdAt: string }[];
  outgoing: { id: string; user: FriendUser; createdAt: string }[];
};

type CommentRow = {
  id: string;
  body: string;
  createdAt: string;
  author: { id: string; name: string; avatar: string | null };
};

const ACHIEVEMENTS_DEF = [
  { id: "first-game", title: "Первый шаг", desc: "Сыграйте первую игру", icon: Gamepad2, check: (s: any) => s.totalGames >= 1 },
  { id: "five-games", title: "Разминка", desc: "5 игр", icon: Gamepad2, check: (s: any) => s.totalGames >= 5 },
  { id: "ten-games", title: "Завсегдатай", desc: "10 игр", icon: Gamepad2, check: (s: any) => s.totalGames >= 10 },
  { id: "twenty-five-games", title: "Опытный", desc: "25 игр", icon: Gamepad2, check: (s: any) => s.totalGames >= 25 },
  { id: "fifty-games", title: "Ветеран", desc: "50 игр", icon: Trophy, check: (s: any) => s.totalGames >= 50 },
  { id: "hundred-games", title: "Сотня игр", desc: "100 игр", icon: Trophy, check: (s: any) => s.totalGames >= 100 },
  { id: "two-fifty-games", title: "Не остановить", desc: "250 игр", icon: Trophy, check: (s: any) => s.totalGames >= 250 },
  { id: "streak-5", title: "Серия 5", desc: "Лучшая серия от 5", icon: Flame, check: (s: any) => s.bestOverall >= 5 },
  { id: "streak-10", title: "Серия 10", desc: "Лучшая серия от 10", icon: Flame, check: (s: any) => s.bestOverall >= 10 },
  { id: "streak-15", title: "Серия 15", desc: "Лучшая серия от 15", icon: Flame, check: (s: any) => s.bestOverall >= 15 },
  { id: "streak-25", title: "Серия 25", desc: "Лучшая серия от 25", icon: Flame, check: (s: any) => s.bestOverall >= 25 },
  { id: "streak-35", title: "Серия 35", desc: "Лучшая серия от 35", icon: Flame, check: (s: any) => s.bestOverall >= 35 },
  { id: "streak-50", title: "Серия 50", desc: "Лучшая серия от 50", icon: Flame, check: (s: any) => s.bestOverall >= 50 },
  { id: "streak-75", title: "Серия 75", desc: "Лучшая серия от 75", icon: Flame, check: (s: any) => s.bestOverall >= 75 },
  { id: "streak-100", title: "Сотня", desc: "Лучшая серия от 100", icon: Crown, check: (s: any) => s.bestOverall >= 100 },
  { id: "streak-150", title: "Легенда серии", desc: "Лучшая серия от 150", icon: Crown, check: (s: any) => s.bestOverall >= 150 },
  { id: "spotify-player", title: "Спотифайщик", desc: "10 игр в Spotify", icon: Sparkles, check: (s: any) => (s.gamesByFeed?.SPOTIFY ?? 0) >= 10 },
  { id: "yandex-player", title: "Яндексоид", desc: "10 игр в Яндекс Музыке", icon: Sparkles, check: (s: any) => (s.gamesByFeed?.YANDEX ?? 0) >= 10 },
  { id: "spotify-master", title: "Мастер Spotify", desc: "Серия 25 в Spotify", icon: Trophy, check: (s: any) => (s.bestByFeed?.SPOTIFY ?? 0) >= 25 },
  { id: "yandex-master", title: "Мастер Яндекса", desc: "Серия 25 в Яндексе", icon: Trophy, check: (s: any) => (s.bestByFeed?.YANDEX ?? 0) >= 25 },
  { id: "triple", title: "Обе платформы", desc: "Играли на Spotify и в Яндексе", icon: Sparkles, check: (s: any) => s.feedsPlayed >= 2 },
  { id: "survivor", title: "Выживший", desc: "10 игр до поражения", icon: Flame, check: (s: any) => s.survivalGames >= 10 },
  { id: "marathoner", title: "Марафонец", desc: "10 марафонов", icon: Trophy, check: (s: any) => s.marathonGames >= 10 },
  { id: "track-lover", title: "Треки", desc: "20 игр по трекам", icon: Gamepad2, check: (s: any) => s.trackGames >= 20 },
  { id: "artist-lover", title: "Артисты", desc: "20 игр по артистам", icon: Star, check: (s: any) => s.artistGames >= 20 },
  { id: "high-scorer", title: "Высокий счёт", desc: "Серия от 50 в любой категории", icon: Crown, check: (s: any) => s.bestOverall >= 50 },
  { id: "creator", title: "Создатель", desc: "Создайте плейлист", icon: ListMusic, check: (s: any) => s.createdCount >= 1 },
  { id: "creator-5", title: "Продюсер", desc: "5 созданных плейлистов", icon: ListMusic, check: (s: any) => s.createdCount >= 5 },
  { id: "collector", title: "Коллекционер", desc: "Сохраните чужой плейлист", icon: ListMusic, check: (s: any) => s.savedCount >= 1 },
  { id: "collector-5", title: "Архивариус", desc: "5 сохранённых плейлистов", icon: ListMusic, check: (s: any) => s.savedCount >= 5 },
  { id: "social", title: "Душа компании", desc: "Добавьте друга", icon: Users, check: (s: any) => s.friendsCount >= 1 },
  { id: "social-5", title: "Популярный", desc: "5 друзей", icon: Users, check: (s: any) => s.friendsCount >= 5 },
  { id: "social-10", title: "Звезда общения", desc: "10 друзей", icon: Users, check: (s: any) => s.friendsCount >= 10 },
  { id: "commented", title: "Замеченный", desc: "Получите комментарий", icon: MessageSquare, check: (s: any) => s.commentsCount >= 1 },
  { id: "commented-5", title: "Обсуждаемый", desc: "5 комментариев", icon: MessageSquare, check: (s: any) => s.commentsCount >= 5 },
  { id: "commented-10", title: "Легенда чата", desc: "10 комментариев", icon: MessageSquare, check: (s: any) => s.commentsCount >= 10 },
  { id: "rating-100", title: "Рейтинг 100", desc: "Достигните рейтинга 100", icon: Award, check: (s: any) => s.rating >= 100 },
  { id: "rating-300", title: "Рейтинг 300", desc: "Достигните рейтинга 300", icon: Award, check: (s: any) => s.rating >= 300 },
  { id: "rating-700", title: "Рейтинг 700", desc: "Достигните рейтинга 700", icon: Award, check: (s: any) => s.rating >= 700 },
  { id: "rating-1500", title: "Рейтинг 1500", desc: "Достигните рейтинга 1500", icon: Crown, check: (s: any) => s.rating >= 1500 },
];

function tierFor(rating: number) {
  if (rating >= 1500) return { name: "Легенда", color: "text-[#ffd700]", next: null };
  if (rating >= 700) return { name: "Про", color: "text-[#b06bff]", next: 1500 };
  if (rating >= 300) return { name: "Опытный", color: "text-yandex", next: 700 };
  if (rating >= 100) return { name: "Игрок", color: "text-spotify", next: 300 };
  return { name: "Новичок", color: "text-white/60", next: 100 };
}

export function ProfileDashboard({
  userId,
  user: initialUser,
  scores: initialScores,
  createdPlaylists: initialCreated,
  savedPlaylists: initialSaved,
  likedPlaylists: initialLiked,
  friends: initialFriends,
  comments: initialComments,
}: {
  userId: string;
  user: User;
  scores: Score[];
  createdPlaylists: PlaylistRow[];
  savedPlaylists: PlaylistRow[];
  likedPlaylists: PlaylistRow[];
  friends: FriendsData;
  comments: CommentRow[];
}) {
  const [user, setUser] = useState<User>(initialUser);
  const [scores] = useState<Score[]>(initialScores);
  const [created, setCreated] = useState<PlaylistRow[]>(initialCreated);
  const [saved, setSaved] = useState<PlaylistRow[]>(initialSaved);
  const [liked, setLiked] = useState<PlaylistRow[]>(initialLiked);
  const [friends, setFriends] = useState<FriendsData>(initialFriends);
  const [comments, setComments] = useState<CommentRow[]>(initialComments);

  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [friendQuery, setFriendQuery] = useState("");
  const [friendMsg, setFriendMsg] = useState<string | null>(null);
  const [friendBusy, setFriendBusy] = useState(false);

  const [commentBody, setCommentBody] = useState("");
  const [commentBusy, setCommentBusy] = useState(false);

  const [playlistTab, setPlaylistTab] = useState<"created" | "saved" | "liked">("created");
  const [tab, setTab] = useState<"overview" | "achievements" | "playlists" | "friends" | "comments" | "games">("overview");
  const [settingsOpen, setSettingsOpen] = useState(false);

  const openSettings = () => {
    setProfileMsg(null);
    setSettingsOpen(true);
  };

  const stats = useMemo(() => {
    const bestByFeed: Record<string, number> = {};
    const gamesByFeed: Record<string, number> = {};
    let survivalGames = 0;
    let marathonGames = 0;
    let trackGames = 0;
    let artistGames = 0;
    for (const s of scores) {
      bestByFeed[s.category] = Math.max(bestByFeed[s.category] ?? 0, s.score);
      gamesByFeed[s.category] = (gamesByFeed[s.category] ?? 0) + 1;
      if (s.mode === "SURVIVAL") survivalGames += 1;
      if (s.mode === "MARATHON") marathonGames += 1;
      if (s.kind === "TRACKS") trackGames += 1;
      if (s.kind === "ARTISTS") artistGames += 1;
    }
    const bestOverall = Math.max(0, ...Object.values(bestByFeed));
    const totalGames = scores.length;
    const feedsPlayed = Object.keys(gamesByFeed).length;
    const createdCount = created.length;
    const savedCount = saved.length;
    const friendsCount = friends.accepted.length;
    const commentsCount = comments.length;
    const rating =
      Object.values(bestByFeed).reduce((a, b) => a + b * 5, 0) +
      totalGames * 2 +
      createdCount * 20 +
      savedCount * 10 +
      friendsCount * 5 +
      commentsCount * 3 +
      0;
    const baseStats = {
      bestByFeed,
      gamesByFeed,
      bestOverall,
      totalGames,
      feedsPlayed,
      createdCount,
      savedCount,
      friendsCount,
      commentsCount,
      survivalGames,
      marathonGames,
      trackGames,
      artistGames,
    };
    const achievementsUnlocked = ACHIEVEMENTS_DEF.filter((a) =>
      a.check({ ...baseStats, rating: 0 }),
    ).length;
    const ratingFinal = rating + achievementsUnlocked * 25;
    return {
      ...baseStats,
      rating: ratingFinal,
      achievementsUnlocked,
    };
  }, [scores, created, saved, friends, comments]);

  const achievements = useMemo(() => {
    return ACHIEVEMENTS_DEF.map((a) => ({
      ...a,
      unlocked: a.check(stats),
    }));
  }, [stats]);

  const tier = tierFor(stats.rating);

  const sendFriendRequest = async () => {
    if (!friendQuery.trim()) return;
    setFriendBusy(true);
    setFriendMsg(null);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", query: friendQuery.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось отправить");
      setFriendMsg(
        data.status === "accepted"
          ? `Теперь вы друзья с ${data.user?.name ?? ""}`
          : "Заявка отправлена",
      );
      setFriendQuery("");
      // refresh friends
      const r = await fetch("/api/friends");
      if (r.ok) setFriends(await r.json());
    } catch (e) {
      setFriendMsg(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setFriendBusy(false);
    }
  };

  const friendAction = async (action: string, payload: Record<string, string>) => {
    setFriendBusy(true);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка");
      const r = await fetch("/api/friends");
      if (r.ok) setFriends(await r.json());
    } catch (e) {
      setFriendMsg(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setFriendBusy(false);
    }
  };

  const postComment = async () => {
    if (!commentBody.trim()) return;
    setCommentBusy(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId: userId, body: commentBody.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось отправить");
      setComments((prev) => [data.comment, ...prev]);
      setCommentBody("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setCommentBusy(false);
    }
  };

  const deleteComment = async (id: string) => {
    if (!window.confirm("Удалить комментарий?")) return;
    try {
      const res = await fetch(`/api/comments/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Не удалось удалить");
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    }
  };

  const refreshPlaylists = async () => {
    const [c, s, l] = await Promise.all([
      fetch(`/api/community-playlists?owner=${userId}`).then((r) => r.json()),
      fetch(`/api/community-playlists?saved=1`).then((r) => r.json()),
      fetch(`/api/community-playlists?liked=1`).then((r) => r.json()),
    ]);
    if (c.playlists) setCreated(c.playlists);
    if (s.playlists) setSaved(s.playlists);
    if (l.playlists) setLiked(l.playlists);
  };

  const toggleSavePlaylist = async (playlist: PlaylistRow, save: boolean) => {
    try {
      const res = await fetch(`/api/community-playlists/${playlist.id}/save`, {
        method: save ? "POST" : "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка");
      await refreshPlaylists();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    }
  };

  const toggleLikePlaylist = async (playlist: PlaylistRow, like: boolean) => {
    try {
      const res = await fetch(`/api/community-playlists/${playlist.id}/like`, {
        method: like ? "POST" : "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка");
      setCreated((prev) =>
        prev.map((item) =>
          item.id === playlist.id
            ? {
                ...item,
                likedByMe: like,
                likes: typeof data.likes === "number" ? data.likes : item.likes,
                reputation:
                  typeof data.reputation === "number"
                    ? data.reputation
                    : item.reputation,
              }
            : item,
        ),
      );
      setSaved((prev) =>
        prev.map((item) =>
          item.id === playlist.id
            ? {
                ...item,
                likedByMe: like,
                likes: typeof data.likes === "number" ? data.likes : item.likes,
                reputation:
                  typeof data.reputation === "number"
                    ? data.reputation
                    : item.reputation,
              }
            : item,
        ),
      );
      if (like) {
        if (!liked.some((item) => item.id === playlist.id)) {
          setLiked((prev) => [{ ...playlist, likedByMe: true }, ...prev]);
        }
      } else {
        setLiked((prev) => prev.filter((item) => item.id !== playlist.id));
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    }
  };

  const togglePublicPlaylist = async (playlist: PlaylistRow, isPublic: boolean) => {
    try {
      const res = await fetch(`/api/community-playlists/${playlist.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка");
      setCreated((prev) =>
        prev.map((item) =>
          item.id === playlist.id ? { ...item, isPublic } : item,
        ),
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    }
  };

  const importToLocal = (playlist: PlaylistRow) => {
    // We don't have track objects; create a minimal local playlist from ids is not possible without catalog.
    // Instead, redirect to playlists page? Show message.
    alert(
      "Импорт в локальные плейлисты доступен по ссылке плейлиста. Откройте плейлист и сохраните его себе.",
    );
  };

  const recentScores = scores.slice(0, 8);
  const activePlaylists =
    playlistTab === "created" ? created : playlistTab === "saved" ? saved : liked;

  return (
    <div className="mt-4 flex flex-col gap-3 sm:h-[calc(100dvh-130px)] sm:overflow-hidden">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-4 backdrop-blur-md">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.04] text-[16px] font-semibold text-white/80">
            {user.avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.avatar} alt="" className="h-full w-full object-cover" />
            ) : (
              initials(user.name)
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-[18px] font-semibold text-white">{user.name}</h1>
            <p className="mt-0.5 text-[12px] font-medium text-white/45">@{user.username}</p>
            <p className="text-[13px] text-white/40">{user.email}</p>
            {user.bio ? (
              <p className="mt-2 max-w-[640px] text-[13px] leading-relaxed text-white/55">
                {user.bio}
              </p>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-white/35">
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1">
                С нами с {new Date(user.createdAt).toLocaleDateString("ru-RU")}
              </span>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-semibold text-white/55">
                {tier.name}
              </span>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono">
                Рейтинг {formatNumber(stats.rating)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openSettings}
              className="btn btn-ghost h-10 rounded-lg px-4 text-[12px] font-semibold active:scale-95 sm:h-9"
            >
              <Settings size={14} />
              Настройки
            </button>
            <Link
              href="/playlists"
              className="btn btn-ghost h-10 rounded-lg px-4 text-[12px] font-semibold active:scale-95 sm:h-9"
            >
              <ListMusic size={14} />
              Плейлисты
            </Link>
          </div>
        </div>

        {profileMsg ? (
          <p className="mt-4 text-[12px] text-white/45">{profileMsg}</p>
        ) : null}

        {/* Rating progress */}
        <div className="mt-6">
          <div className="flex items-center justify-between text-[11px] text-white/40">
            <span>Прогресс до следующего уровня</span>
            <span className="font-mono">
              {tier.next ? `${formatNumber(stats.rating)} / ${formatNumber(tier.next)}` : "Максимум"}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-white/45 transition-all"
              style={{
                width: tier.next
                  ? `${Math.min(100, (stats.rating / tier.next) * 100)}%`
                  : "100%",
              }}
            />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4">
        {[
          { label: "Лучшая серия", value: formatNumber(stats.bestOverall), icon: Trophy, color: "text-white/45" },
          { label: "Всего игр", value: formatNumber(stats.totalGames), icon: Gamepad2, color: "text-white/45" },
          { label: "Достижений", value: `${stats.achievementsUnlocked}/${achievements.length}`, icon: Award, color: "text-white/45" },
          { label: "Друзей", value: formatNumber(stats.friendsCount), icon: Users, color: "text-white/45" },
        ].map((item) => (
          <div key={item.label} className="rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-3.5 sm:rounded-[24px] sm:p-5">
            <item.icon size={18} className={item.color} />
            <p className="mt-2.5 font-mono text-[22px] font-black leading-none text-white sm:mt-3 sm:text-[28px]">
              {item.value}
            </p>
            <p className="mt-1.5 text-[10.5px] text-white/50 sm:mt-2 sm:text-[11px]">{item.label}</p>
          </div>
        ))}
      </section>

      {/* Tabs */}
      <div className="flex shrink-0 flex-wrap gap-1.5 rounded-[16px] border border-white/[0.08] bg-[#0c0e12]/60 p-1.5">
        {[
          { id: "overview", label: "Обзор" },
          { id: "achievements", label: `Достижения ${stats.achievementsUnlocked}/${achievements.length}` },
          { id: "playlists", label: `Плейлисты ${created.length + saved.length + liked.length}` },
          { id: "friends", label: `Друзья ${friends.accepted.length}` },
          { id: "comments", label: `Комменты ${comments.length}` },
          { id: "games", label: `Игры ${scores.length}` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={clsx(
              "h-9 rounded-full px-3 text-[11px] font-semibold transition active:scale-95",
              tab === t.id ? "bg-white/[0.12] text-white" : "text-white/40 hover:text-white/70",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-1 sm:overflow-auto sm:pr-1">
      {tab === "overview" && (
      <>
      {/* Best per feed */}
      <section className="rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-4">
        <h2 className="text-[16px] font-bold text-white">Статистика по платформам</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[
            { feed: "SPOTIFY", label: "Spotify", color: "text-spotify" },
            { feed: "YANDEX", label: "Яндекс Музыка", color: "text-yandex" },
          ].map((f) => (
            <div key={f.feed} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
              <p className={clsx("text-[12px] font-bold", f.color)}>{f.label}</p>
              <p className="mt-2 font-mono text-[24px] font-black text-white">
                {formatNumber(stats.bestByFeed[f.feed] ?? 0)}
              </p>
              <p className="mt-1 text-[10px] text-white/40">
                лучшая серия · {formatNumber(stats.gamesByFeed[f.feed] ?? 0)} игр
              </p>
            </div>
          ))}
        </div>
      </section>

      </>
      )}
      {tab === "achievements" && (
      <section className="rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-4">
        <h2 className="text-[16px] font-bold text-white">Достижения</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {achievements.map((a) => (
            <div
              key={a.id}
              className={clsx(
                "flex items-center gap-3 rounded-2xl border p-3 transition",
                a.unlocked
                  ? "border-[#1df76e]/25 bg-[#1df76e]/[0.06]"
                  : "border-white/[0.06] bg-white/[0.02] opacity-50",
              )}
            >
              <span
                className={clsx(
                  "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
                  a.unlocked ? "bg-[#1df76e]/15 text-[#1df76e]" : "bg-white/[0.04] text-white/30",
                )}
              >
                <a.icon size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12px] font-bold text-white">{a.title}</p>
                <p className="truncate text-[10px] text-white/40">{a.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}
      {tab === "playlists" && (
      <section className="rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-4">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <h2 className="text-[16px] font-bold text-white">Плейлисты</h2>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setPlaylistTab("created")}
              className={clsx(
                "h-9 rounded-full px-3 text-[11px] font-semibold transition active:scale-95",
                playlistTab === "created"
                  ? "bg-white/[0.1] text-white"
                  : "text-white/40 hover:text-white/70",
              )}
            >
              Созданные · {created.length}
            </button>
            <button
              type="button"
              onClick={() => setPlaylistTab("saved")}
              className={clsx(
                "h-9 rounded-full px-3 text-[11px] font-semibold transition active:scale-95",
                playlistTab === "saved"
                  ? "bg-white/[0.1] text-white"
                  : "text-white/40 hover:text-white/70",
              )}
            >
              Сохранённые · {saved.length}
            </button>
            <button
              type="button"
              onClick={() => setPlaylistTab("liked")}
              className={clsx(
                "h-9 rounded-full px-3 text-[11px] font-semibold transition active:scale-95",
                playlistTab === "liked"
                  ? "bg-white/[0.1] text-white"
                  : "text-white/40 hover:text-white/70",
              )}
            >
              Лайкнутые · {liked.length}
            </button>
          </div>
        </div>

        <div className="mt-4">
          {activePlaylists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.015] p-8 text-center">
              <ListMusic size={26} className="mx-auto text-white/20" />
              <p className="mt-2 text-[12px] text-white/40">
                {playlistTab === "created"
                  ? "Вы ещё не создали ни одного плейлиста"
                  : playlistTab === "saved"
                    ? "Вы ещё не сохранили ни одного чужого плейлиста"
                    : "Вы ещё не лайкнули ни один плейлист"}
              </p>
              <Link
                href="/playlists"
                className="btn mt-4 h-9 rounded-full bg-[#b06bff] px-5 text-[12px] font-black text-[#12061c]"
              >
                Перейти к плейлистам
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {activePlaylists.map((pl) => (
                <div
                  key={pl.id}
                  className="flex gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3"
                >
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-white/[0.04]">
                    {pl.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pl.coverUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full w-full place-items-center text-white/20">
                        <ListMusic size={20} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-white">{pl.name}</p>
                    <p className="mt-0.5 text-[10px] text-white/40">
                      {pl.trackCount} треков · {pl.isPublic ? "публичный" : "приватный"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-white/30">
                      от {pl.owner.name}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-white/45">
                      <span className="inline-flex items-center gap-1 text-rose-300/70">
                        <Heart size={10} fill="currentColor" />
                        {formatNumber(pl.likes)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Play size={10} fill="currentColor" />
                        {formatNumber(pl.plays)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#c89bff]">
                        <Star size={10} fill="currentColor" />
                        репутация {formatNumber(pl.reputation)}
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    {pl.owner.id === userId ? (
                      <button
                        type="button"
                        onClick={() => void togglePublicPlaylist(pl, !pl.isPublic)}
                        className={clsx(
                          "grid h-9 w-9 place-items-center rounded-lg border transition active:scale-95 sm:h-8 sm:w-8",
                          pl.isPublic
                            ? "border-spotify/30 bg-spotify/15 text-spotify"
                            : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-white",
                        )}
                        title={pl.isPublic ? "Сделать приватным" : "Сделать публичным"}
                      >
                        {pl.isPublic ? <Globe size={14} /> : <Lock size={14} />}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void toggleSavePlaylist(pl, !pl.savedByMe)}
                        className={clsx(
                          "grid h-9 w-9 place-items-center rounded-lg border transition active:scale-95 sm:h-8 sm:w-8",
                          pl.savedByMe
                            ? "border-spotify/30 bg-spotify/15 text-spotify"
                            : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-white",
                        )}
                        title={pl.savedByMe ? "Убрать из сохранённых" : "Сохранить к себе"}
                      >
                        {pl.savedByMe ? <Check size={14} /> : <Plus size={14} />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void toggleLikePlaylist(pl, !pl.likedByMe)}
                      className={clsx(
                        "grid h-9 w-9 place-items-center rounded-lg border transition active:scale-95 sm:h-8 sm:w-8",
                        pl.likedByMe
                          ? "border-rose-400/35 bg-rose-400/15 text-rose-300"
                          : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-rose-300",
                      )}
                      title={pl.likedByMe ? "Убрать лайк" : "Лайкнуть"}
                    >
                      <Heart size={14} fill={pl.likedByMe ? "currentColor" : "none"} />
                    </button>
                    <Link
                      href={communityPlaylistPlayHref(pl)}
                      className="grid h-9 w-9 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-white/50 transition hover:text-white active:scale-95 sm:h-8 sm:w-8"
                      title="Играть"
                    >
                      <Sparkles size={14} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      )}
      {tab === "friends" && (
      <section className="rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-4">
        <h2 className="text-[16px] font-bold text-white">Друзья</h2>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            value={friendQuery}
            onChange={(e) => setFriendQuery(e.target.value)}
            placeholder="Ник или email друга"
            className="field flex-1 text-[13px]"
          />
          <button
            type="button"
            onClick={sendFriendRequest}
            disabled={friendBusy || !friendQuery.trim()}
            className="btn h-11 rounded-full bg-[#b06bff] px-5 text-[12px] font-black text-[#12061c]"
          >
            {friendBusy ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
            Добавить
          </button>
        </div>
        {friendMsg ? <p className="mt-2 text-[11px] text-white/50">{friendMsg}</p> : null}

        {friends.incoming.length > 0 ? (
          <div className="mt-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/35">
              Входящие · {friends.incoming.length}
            </p>
            <div className="mt-2 space-y-2">
              {friends.incoming.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="flex items-center gap-3">
                    <Avatar user={r.user} />
                    <span className="text-[13px] font-semibold text-white">{r.user.name}</span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => friendAction("accept", { requestId: r.id })}
                      className="btn h-9 rounded-full bg-spotify px-3 text-[11px] font-black text-[#04170c] active:scale-95"
                    >
                      Принять
                    </button>
                    <button
                      type="button"
                      onClick={() => friendAction("decline", { requestId: r.id })}
                      className="grid h-9 w-9 place-items-center rounded-full border border-white/[0.08] text-white/40 hover:text-white active:scale-95"
                    >
                      <X size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {friends.outgoing.length > 0 ? (
          <div className="mt-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/35">
              Исходящие · {friends.outgoing.length}
            </p>
            <div className="mt-2 space-y-2">
              {friends.outgoing.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="flex items-center gap-3">
                    <Avatar user={r.user} />
                    <span className="text-[13px] font-semibold text-white">{r.user.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => friendAction("cancel", { requestId: r.id })}
                    className="text-[11px] text-white/40 hover:text-white"
                  >
                    Отменить
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mt-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/35">
            Мои друзья · {friends.accepted.length}
          </p>
          {friends.accepted.length === 0 ? (
            <p className="mt-2 text-[12px] text-white/40">Пока нет друзей</p>
          ) : (
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {friends.accepted.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                  <div className="flex items-center gap-3">
                    <Avatar user={r.friend} />
                    <span className="text-[13px] font-semibold text-white">{r.friend.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => friendAction("remove", { userId: r.friend.id })}
                    className="-mr-1 grid h-9 w-9 place-items-center rounded-lg text-white/30 hover:bg-red-500/15 hover:text-red-300 active:scale-95"
                    title="Удалить"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
      )}
      {tab === "comments" && (
      <section className="rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-4">
        <h2 className="text-[16px] font-bold text-white">Комментарии</h2>

        <div className="mt-4 flex flex-col gap-2">
          <textarea
            value={commentBody}
            onChange={(e) => setCommentBody(e.target.value)}
            rows={2}
            maxLength={500}
            placeholder="Оставить комментарий на своей странице…"
            className="field resize-none text-[13px]"
          />
          <button
            type="button"
            onClick={postComment}
            disabled={commentBusy || !commentBody.trim()}
            className="btn h-9 self-end rounded-full bg-white/[0.08] px-4 text-[12px] font-semibold text-white hover:bg-white/[0.14]"
          >
            {commentBusy ? <Loader2 size={13} className="animate-spin" /> : <MessageSquare size={13} />}
            Отправить
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {comments.length === 0 ? (
            <p className="text-[12px] text-white/40">Комментариев пока нет</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar user={c.author} />
                    <div>
                      <p className="text-[12.5px] font-bold text-white">{c.author.name}</p>
                      <p className="text-[9px] text-white/30">
                        {new Date(c.createdAt).toLocaleString("ru-RU")}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteComment(c.id)}
                    className="-mr-1 grid h-9 w-9 place-items-center rounded-lg text-white/30 hover:bg-red-500/15 hover:text-red-300 active:scale-95"
                    title="Удалить"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-white/70">{c.body}</p>
              </div>
            ))
          )}
        </div>
      </section>
      )}
      {tab === "games" && (
      <section className="rounded-[20px] border border-white/[0.08] bg-[#0c0e12]/85 p-4">
        <h2 className="text-[16px] font-bold text-white">Последние игры</h2>
        {recentScores.length === 0 ? (
          <p className="mt-3 text-[12px] text-white/40">Ещё нет сыгранных игр</p>
        ) : (
          <div className="mt-4 space-y-2">
            {recentScores.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 text-[13px]"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[10px] font-bold text-white/60">
                    {s.category}
                  </span>
                  <span className="truncate text-white/60">{s.kind ?? "—"}</span>
                  <span className="truncate text-white/40">{s.mode ?? "—"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-black text-white">{formatNumber(s.score)}</span>
                  <span className="text-[10px] text-white/30">
                    {new Date(s.date).toLocaleDateString("ru-RU")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}
      </div>

      <ProfileSettings
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        user={user}
        rating={stats.rating}
        onSaved={(next) => {
          setUser(next);
          setProfileMsg("Профиль обновлён");
        }}
      />
    </div>
  );
}

function Avatar({ user }: { user: { name: string; avatar: string | null } }) {
  return (
    <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full border border-white/[0.1] bg-white/[0.05] text-[11px] font-bold text-white">
      {user.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={user.avatar} alt="" className="h-full w-full object-cover" />
      ) : (
        initials(user.name)
      )}
    </span>
  );
}