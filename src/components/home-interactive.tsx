"use client";

import {
  ArrowRight,
  CalendarDays,
  Flame,
  Gamepad2,
  ListMusic,
  Music2,
  Play,
  Settings2,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  CategoryCards,
  CATEGORY_CARDS,
  type CategoryId,
} from "@/components/category-cards";
import { DailyCountdown } from "@/components/daily-countdown";
import { formatNumber, initials } from "@/lib/format";
import {
  DEFAULT_GAME_CONFIG,
  applyMotionPreference,
  gameConfigToQuery,
  readGamePreferences,
  type GameConfig,
  type GameFeed,
} from "@/lib/game-config";
import type { LeaderboardEntry } from "@/lib/leaderboard";
import type { Category } from "@/lib/categories";

type HomeInteractiveProps = {
  dayKey: string;
  dailyFormattedDate: string;
  dailyCategory: Category;
  dailyTitle: string;
  dailyHint: string;
  dailyTrack: { title: string; artist: string; coverUrl: string } | null;
  playersToday: number;
  userId?: string;
  bestScore: number;
  streak: number;
  gamesPlayed: number;
  topRows: LeaderboardEntry[];
};

export function HomeInteractive({
  dayKey,
  dailyFormattedDate,
  dailyCategory,
  dailyTitle,
  dailyHint,
  dailyTrack,
  playersToday,
  userId,
  bestScore,
  streak,
  gamesPlayed,
  topRows,
}: HomeInteractiveProps) {
  const [activeCategory, setActiveCategory] = useState<CategoryId>("SPOTIFY");
  const [savedConfig, setSavedConfig] = useState<GameConfig | null>(null);

  const currentMeta =
    CATEGORY_CARDS.find((c) => c.id === activeCategory) ?? CATEGORY_CARDS[0];

  useEffect(() => {
    const preferences = readGamePreferences();
    if (preferences) {
      setSavedConfig(preferences.config);
      applyMotionPreference(preferences.animations);
    }
  }, []);

  const isPlayable = activeCategory === "SPOTIFY" || activeCategory === "YANDEX";
  const activeFeed: GameFeed = activeCategory === "YANDEX" ? "YANDEX" : "SPOTIFY";
  const playConfig: GameConfig = {
    ...(savedConfig ?? DEFAULT_GAME_CONFIG),
    feed: activeFeed,
  };
  const playHref = `/solo?${gameConfigToQuery(playConfig)}`;
  const playLabel = !isPlayable
    ? "Играть в Spotify"
    : currentMeta.id === "YANDEX"
      ? "Играть в Яндекс Музыке"
      : `Играть в ${currentMeta.label}`;

  const dailyAccent = dailyCategory === "SPOTIFY" ? "text-spotify" : "text-yandex";
  const dailyLabel = dailyCategory === "SPOTIFY" ? "Spotify" : "Яндекс Музыка";

  return (
    <div className="shell pb-6 pt-5 sm:pt-7">
      {/* ---------- hero ---------- */}
      <section className="grid gap-4 lg:grid-cols-[1.18fr_0.82fr] lg:items-stretch">
        <div className="flex min-w-0 flex-col justify-center py-2 sm:py-4">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: "var(--theme-accent)" }}
            />
            <p className="eyebrow">Музыкальная игра на реальных данных</p>
          </div>
          <h1 className="mt-3.5 font-display text-[clamp(26px,7vw,58px)] font-extrabold italic leading-[0.95] tracking-[-0.04em] sm:whitespace-nowrap">
            <span className="text-spotify">БОЛЬШЕ</span>
            <span className="font-normal text-white/30">/</span>
            <span className="text-lower">меньше</span>
          </h1>
          <p className="mt-4 max-w-[520px] text-[14px] leading-relaxed text-white/50 sm:text-[15px]">
            Угадайте, где больше просмотров, прослушиваний и слушателей.
            Выберите категорию ниже и проверьте свою интуицию.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href={playHref}
              style={{
                background: "var(--button-gradient, var(--theme-accent))",
                color: "var(--button-text)",
                boxShadow: "0 12px 38px -6px var(--button-glow)",
              }}
              className="btn h-14 w-full justify-center rounded-full px-6 text-[15px] font-black transition-all duration-300 hover:scale-[1.03] active:scale-95 sm:w-auto sm:h-[58px] sm:px-9 sm:text-[16px] xl:h-[62px] xl:px-11 xl:text-[17px]"
            >
              <Play size={18} fill="currentColor" />
              {playLabel}
            </Link>
            <Link
              href={`/solo?daily=${dayKey}`}
              className="btn btn-ghost h-12 flex-1 px-3 text-[13px] font-medium active:scale-95 sm:flex-none sm:px-5"
            >
              <CalendarDays size={15} />
              Игра дня
            </Link>
            <Link
              href="/modes"
              className="btn btn-ghost h-12 flex-1 px-3 text-[13px] font-medium active:scale-95 sm:flex-none sm:px-5"
            >
              <Settings2 size={15} />
              Настроить
            </Link>
            <Link
              href="/playlists"
              className="btn btn-ghost h-12 flex-1 px-3 text-[13px] font-medium active:scale-95 sm:flex-none sm:px-5"
            >
              <ListMusic size={15} />
              Плейлисты
            </Link>
          </div>
        </div>

        {/* Daily card */}
        <article className="relative flex min-w-0 flex-col justify-between overflow-hidden rounded-[24px] border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-[12px] font-semibold text-white/90">
              <CalendarDays size={14} className={dailyAccent} />
              Игра дня
            </p>
            <span className="text-[11px] font-medium text-white/40">
              {dailyFormattedDate}
            </span>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="relative h-[96px] w-[96px] shrink-0 overflow-hidden rounded-2xl border border-white/[0.09] bg-white/[0.03] sm:h-[104px] sm:w-[104px]">
              {dailyTrack ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={dailyTrack.coverUrl}
                  alt={`${dailyTrack.title} — ${dailyTrack.artist}`}
                  className="h-full w-full object-cover"
                  draggable={false}
                />
              ) : (
                <span className="grid h-full w-full place-items-center text-white/20">
                  <Music2 size={30} strokeWidth={1.5} />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className={`text-[10px] font-bold uppercase tracking-[0.16em] ${dailyAccent}`}>
                {dailyLabel}
              </p>
              <h2 className="mt-1 text-[17px] font-bold leading-tight tracking-[-0.02em] text-white">
                {dailyTitle}
              </h2>
              <p className="mt-1 line-clamp-1 text-[11px] text-white/45">
                {dailyHint}
              </p>
              {dailyTrack ? (
                <p className="mt-2 truncate text-[11px] text-white/35">
                  {dailyTrack.title} · {dailyTrack.artist}
                </p>
              ) : null}
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-white/40">
            <span className="flex items-center gap-1.5">
              <Users size={12} className="text-white/50" />
              {playersToday > 0 ? (
                <span>
                  Игроков сегодня:{" "}
                  <strong className="text-white/80">{formatNumber(playersToday)}</strong>
                </span>
              ) : (
                "Будьте первым сегодня"
              )}
            </span>
            <Link
              href={`/solo?daily=${dayKey}`}
              className="inline-flex items-center gap-1 font-semibold text-white/70 transition hover:text-white"
            >
              Сыграть <ArrowRight size={11} />
            </Link>
          </div>
        </article>
      </section>

      {/* ---------- categories section ---------- */}
      <section className="mt-8">
        <div className="mb-3.5 flex items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Темы и режимы</p>
            <h2 className="mt-1 text-[20px] font-bold tracking-[-0.025em] text-white">
              Категории
            </h2>
          </div>
          <Link
            href="/modes"
            className="hidden items-center gap-1 text-[12px] font-semibold text-white/40 transition hover:text-white sm:inline-flex"
          >
            Все режимы и настройки <ArrowRight size={12} />
          </Link>
        </div>
        <CategoryCards
          activeCategory={activeCategory}
          onSelectCategory={(id) => setActiveCategory(id)}
        />
      </section>

      {/* ---------- stats & records widgets ---------- */}
      <section className="mt-5 grid gap-3.5 lg:grid-cols-[1.45fr_1fr]">
        <div className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-white/[0.08] bg-white/[0.02] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-3.5">
            <h3 className="text-[14px] font-bold text-white">Личный прогресс</h3>
            <Link
              href={userId ? "/profile" : "/login?callbackUrl=/"}
              className="text-[11px] font-medium text-white/40 transition hover:text-white"
            >
              {userId ? "Перейти в профиль" : "Войти в аккаунт"}
            </Link>
          </div>
          <div className="my-5 grid grid-cols-3 divide-x divide-white/[0.06] text-center sm:text-left">
            <div className="pr-3">
              <span className="text-yandex">
                <Trophy size={17} strokeWidth={2} />
              </span>
              <p className="mt-2.5 font-mono text-[26px] font-bold leading-none tracking-[-0.04em] text-white tabular">
                {formatNumber(bestScore)}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-white/60">Рекорд</p>
              <p className="text-[9px] uppercase tracking-wider text-white/30">лучшая серия</p>
            </div>
            <div className="px-3">
              <span className="text-spotify">
                <Flame size={17} strokeWidth={2} />
              </span>
              <p className="mt-2.5 font-mono text-[26px] font-bold leading-none tracking-[-0.04em] text-white tabular">
                {formatNumber(streak)}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-white/60">Дней в игре</p>
              <p className="text-[9px] uppercase tracking-wider text-white/30">серия дней</p>
            </div>
            <div className="pl-3">
              <span className="text-white/60">
                <Gamepad2 size={17} strokeWidth={2} />
              </span>
              <p className="mt-2.5 font-mono text-[26px] font-bold leading-none tracking-[-0.04em] text-white tabular">
                {formatNumber(gamesPlayed)}
              </p>
              <p className="mt-1.5 text-[11px] font-medium text-white/60">Игр сыграно</p>
              <p className="text-[9px] uppercase tracking-wider text-white/30">всего партий</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11px] text-white/40">
            <span>
              Категория сейчас:{" "}
              <strong className="text-white/80">{currentMeta.label}</strong>
            </span>
            <Link
              href={playHref}
              className="inline-flex items-center gap-1 font-semibold text-white/80 transition hover:text-white"
            >
              Начать раунд <ArrowRight size={12} />
            </Link>
          </div>
        </div>

        {/* Top players */}
        <div className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-white/[0.08] bg-white/[0.02] p-5">
          <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-3.5">
            <h3 className="flex items-center gap-2 text-[14px] font-bold text-white">
              <Trophy size={14} className="text-yandex" />
              Топ игроков
            </h3>
            <Link
              href="/leaderboard"
              className="text-[11px] font-medium text-white/40 transition hover:text-white"
            >
              Все рекорды →
            </Link>
          </div>
          <div className="my-3 flex-1">
            {topRows.length > 0 ? (
              <ul className="divide-y divide-white/[0.04]">
                {topRows.map((entry, index) => (
                  <li
                    key={entry.userId}
                    className="flex items-center justify-between py-2 text-[12px]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="w-4 font-mono text-[11px] text-white/30">
                        0{index + 1}
                      </span>
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-white/[0.06] text-[10px] font-semibold text-white/80">
                        {entry.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={entry.avatar}
                            alt=""
                            className="h-full w-full rounded-full object-cover"
                          />
                        ) : (
                          initials(entry.name)
                        )}
                      </span>
                      <span className="truncate font-medium text-white/80">
                        {entry.name}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-white tabular">
                      {formatNumber(entry.score)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-[12px] text-white/30">
                Пока нет сохранённых серий
              </p>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.06] pt-3 text-[11px] text-white/40">
            <span>До сброса дня:</span>
            <DailyCountdown />
          </div>
        </div>
      </section>
    </div>
  );
}
