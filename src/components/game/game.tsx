"use client";

import {
  ArrowDown,
  ArrowUp,
  AudioLines,
  CalendarDays,
  CircleAlert,
  Heart,
  ListMusic,
  Loader2,
  RotateCcw,
  Settings2,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { CategoryTabs } from "@/components/category-tabs";
import { GameOver, type SaveState } from "@/components/game/game-over";
import { TrackCard } from "@/components/game/track-card";
import { formatDayKey } from "@/lib/daily";
import {
  FEED_META,
  GAME_KIND_META,
  GAME_MODE_META,
  applyMotionPreference,
  readGamePreferences,
  type GameConfig,
  type GameFeed,
} from "@/lib/game-config";
import { playlistFingerprint } from "@/lib/playlists";
import {
  isMuted,
  playClick,
  playLose,
  playRecord,
  playWin,
  toggleMuted,
} from "@/lib/sound";
import type {
  GuessDirection,
  GuessResponse,
  LastResult,
  RoundResponse,
} from "@/lib/types";

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function bestKey(
  config: GameConfig,
  daily?: string | null,
  playlistKey?: string | null,
) {
  if (daily) {
    return `hol:daily:${daily}:${config.feed}:${config.kind}`;
  }
  const variant =
    config.mode === "MARATHON"
      ? `${config.rounds}x${config.lives}`
      : "endless";
  if (playlistKey) {
    return `hol:best:playlist:${playlistKey}:${config.mode}:${variant}`;
  }
  return `hol:best:v2:${config.feed}:${config.kind}:${config.mode}:${variant}`;
}

function readBest(
  config: GameConfig,
  daily?: string | null,
  playlistKey?: string | null,
): number {
  try {
    return (
      Number(
        window.localStorage.getItem(bestKey(config, daily, playlistKey)) ?? 0,
      ) || 0
    );
  } catch {
    return 0;
  }
}

function StatBadge({
  label,
  value,
  accent,
  icon,
}: {
  label: string;
  value: number;
  accent?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3.5 rounded-[22px] border border-white/[0.08] bg-[#0c0e12]/85 px-4 py-3.5 sm:min-w-[112px] sm:flex-none sm:px-5">
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"
        style={{
          background: accent
            ? `color-mix(in srgb, ${accent} 15%, transparent)`
            : "rgba(255,255,255,0.06)",
          color: accent ?? "#fff",
        }}
      >
        {icon}
      </span>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">
          {label}
        </p>
        <p className="mt-0.5 font-mono text-[24px] font-black leading-none text-white tabular">
          {value}
        </p>
      </div>
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="relative h-[var(--card-h)] animate-pulse overflow-hidden rounded-[28px] border border-white/[0.07] bg-[#0c0e12]/85">
      <div className="flex h-full flex-col justify-between p-4 sm:p-7">
        <div className="h-6 w-32 rounded-full bg-white/[0.06]" />
        <div className="space-y-3">
          <div className="h-3 w-24 rounded bg-white/[0.06]" />
          <div className="h-8 w-3/4 rounded bg-white/[0.08]" />
          <div className="h-px w-full bg-white/[0.06]" />
          <div className="h-12 w-52 rounded bg-white/[0.06]" />
        </div>
      </div>
    </div>
  );
}

export function Game({
  initialConfig,
  daily = null,
  playlist = null,
}: {
  initialConfig: GameConfig;
  daily?: string | null;
  playlist?: { name: string; trackIds: string[] } | null;
}) {
  const { data: session, status } = useSession();
  const { kind, mode, rounds, lives } = initialConfig;
  const isPlaylist = Boolean(playlist);
  const playlistKey = playlist ? playlistFingerprint(playlist.trackIds) : null;
  const playlistIdsParam = playlist?.trackIds.join(",") ?? "";
  const [feed, setFeed] = useState<GameFeed>(
    playlist ? "MIX" : initialConfig.feed,
  );
  const [round, setRound] = useState<RoundResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [phase, setPhase] = useState<"idle" | "revealing" | "won" | "lost">("idle");
  const [outcome, setOutcome] = useState<"win" | "lose" | null>(null);
  const [revealed, setRevealed] = useState<{ streams: number } | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [roundNumber, setRoundNumber] = useState(1);
  const [livesLeft, setLivesLeft] = useState(mode === "MARATHON" ? lives : 1);
  const [gameOver, setGameOver] = useState(false);
  const [endReason, setEndReason] = useState<"lost" | "completed" | null>(null);
  const [lastResult, setLastResult] = useState<LastResult | null>(null);
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [fly, setFly] = useState<{ dx: number; dy: number } | null>(null);
  const [advanceFailed, setAdvanceFailed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [nonce, setNonce] = useState(0);

  const leftRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef<string[]>([]);
  const runIdRef = useRef(0);

  const config: GameConfig = { feed, kind, mode, rounds, lives };
  const displayBest = Math.max(best, score);
  const meta = FEED_META[feed];
  const kindMeta = GAME_KIND_META[kind];
  const modeMeta = GAME_MODE_META[mode];
  const isMarathon = mode === "MARATHON";
  const isArtistMode = kind === "ARTISTS";
  const totalRounds = isMarathon ? rounds : null;

  useEffect(() => {
    setMuted(isMuted());
    const preferences = readGamePreferences();
    applyMotionPreference(preferences?.animations !== false);
  }, []);

  useEffect(() => {
    setBest(readBest(config, daily, playlistKey));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed, kind, mode, rounds, lives, daily, playlistKey]);

  function roundUrl(params?: {
    keep?: string;
    exclude?: string;
    source?: string;
  }) {
    const search = new URLSearchParams({ feed, kind });
    if (daily) search.set("daily", daily);
    if (playlistIdsParam) search.set("playlist", playlistIdsParam);
    if (params?.keep) search.set("keep", params.keep);
    if (params?.exclude) search.set("exclude", params.exclude);
    if (params?.source) search.set("source", params.source);
    return `/api/game/round?${search.toString()}`;
  }

  useEffect(() => {
    runIdRef.current += 1;
    const runId = runIdRef.current;
    const controller = new AbortController();

    setLoading(true);
    setError(null);
    setRound(null);
    setPhase("idle");
    setOutcome(null);
    setRevealed(null);
    setFly(null);
    setScore(0);
    setRoundNumber(1);
    setLivesLeft(isMarathon ? lives : 1);
    setGameOver(false);
    setEndReason(null);
    setLastResult(null);
    setIsNewRecord(false);
    setSaveState("idle");
    setAdvanceFailed(false);
    seenRef.current = [];

    fetch(roundUrl(), { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Не удалось загрузить раунд");
        return data as RoundResponse;
      })
      .then((data) => {
        if (runIdRef.current !== runId) return;
        setRound(data);
        seenRef.current = [data.left.id, data.right.id];
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (runIdRef.current !== runId) return;
        setError(err instanceof Error ? err.message : "Не удалось загрузить раунд");
      })
      .finally(() => {
        if (runIdRef.current === runId) setLoading(false);
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feed, kind, isMarathon, lives, daily, playlistIdsParam, nonce]);

  async function requestNextRound(
    keepId: string | null,
    exclude: string,
    source: string,
  ): Promise<RoundResponse | null> {
    for (let i = 0; i < 3; i++) {
      try {
        const res = await fetch(roundUrl({ keep: keepId ?? undefined, exclude, source }));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Ошибка");
        return data as RoundResponse;
      } catch {
        if (i < 2) await delay(350);
      }
    }
    return null;
  }

  function finishGame(
    finalScore: number,
    reason: "lost" | "completed",
    runId: number,
  ) {
    setEndReason(reason);
    setGameOver(true);
    setPhase(reason === "lost" ? "lost" : "won");

    const previousBest = readBest(config, daily, playlistKey);
    const record = finalScore > previousBest;

    if (record) {
      try {
        window.localStorage.setItem(
          bestKey(config, daily, playlistKey),
          String(finalScore),
        );
      } catch {}
      setBest(finalScore);
      setIsNewRecord(true);
      if (finalScore > 0) window.setTimeout(() => playRecord(), 350);
    } else {
      setBest(previousBest);
    }

    if (isPlaylist) {
      setSaveState("local");
    } else if (status === "authenticated" && session?.user) {
      setSaveState("saving");
      fetch("/api/scores", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: feed,
          score: finalScore,
          kind,
          mode,
          rounds: mode === "MARATHON" ? rounds : undefined,
          lives: mode === "MARATHON" ? lives : undefined,
        }),
      })
        .then((res) => {
          if (runIdRef.current !== runId) return;
          setSaveState(res.ok ? "saved" : "error");
        })
        .catch(() => {
          if (runIdRef.current === runId) setSaveState("error");
        });
    } else {
      setSaveState("guest");
    }
  }

  async function handleGuess(guess: GuessDirection) {
    if (!round || phase !== "idle" || outcome || gameOver) return;

    const runId = runIdRef.current;
    playClick();
    setPhase("revealing");
    setError(null);

    try {
      const response = await fetch("/api/game/guess", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ roundId: round.roundId, guess }),
      });
      const data = (await response.json()) as GuessResponse & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Ошибка проверки ответа");
      if (runIdRef.current !== runId) return;

      setRound((cur) => {
        if (!cur || cur.roundId !== round.roundId) return cur;
        return {
          ...cur,
          right: {
            ...cur.right,
            platformId: data.right.platformId ?? cur.right.platformId ?? null,
            artistPlatformId:
              data.right.artistPlatformId ?? cur.right.artistPlatformId ?? null,
          },
        };
      });
      setRevealed({ streams: data.actual });

      const result: LastResult = {
        answer: data.answer,
        guess,
        leftTitle: round.left.title,
        leftArtist: round.left.artist,
        leftStreams: data.leftStreams,
        rightTitle: round.right.title,
        rightArtist: round.right.artist,
        rightStreams: data.actual,
      };
      setLastResult(result);

      const isCorrect = data.correct;
      const isLastRound = totalRounds !== null && roundNumber >= totalRounds;
      const nextScore = isCorrect ? score + 1 : score;
      const nextLives = isCorrect ? livesLeft : livesLeft - 1;
      const runEnds = !isCorrect && (!isMarathon || nextLives <= 0);

      if (isCorrect) {
        playWin();
        setScore(nextScore);
        setOutcome("win");
      } else {
        playLose();
        setOutcome("lose");
        setLivesLeft(Math.max(0, nextLives));
      }

      if (runEnds || isLastRound) {
        await delay(1200);
        if (runIdRef.current !== runId) return;
        finishGame(
          nextScore,
          isLastRound && isCorrect ? "completed" : "lost",
          runId,
        );
        return;
      }

      const exclude = [...seenRef.current].join(",");
      const source = round.left.category;
      const isMixed = feed === "MIX";
      const isDynamic = isMixed || isPlaylist;
      const nextPromise = requestNextRound(
        isDynamic ? null : round.right.id,
        exclude,
        isDynamic ? "" : source,
      );

      await delay(1100);
      if (runIdRef.current !== runId) return;

      if (!isDynamic) {
        const leftEl = leftRef.current;
        const rightEl = rightRef.current;
        if (leftEl && rightEl) {
          const l = leftEl.getBoundingClientRect();
          const r = rightEl.getBoundingClientRect();
          setFly({ dx: l.left - r.left, dy: l.top - r.top });
        }
        setPhase("won");
      }

      const next = await nextPromise;
      if (!isDynamic) await delay(700);
      if (runIdRef.current !== runId) return;

      if (!next) {
        setAdvanceFailed(true);
        setError("Не удалось загрузить следующий раунд");
        return;
      }

      setRound(next);
      if (isPlaylist) {
        const seen = new Set([
          ...seenRef.current,
          next.left.id,
          next.right.id,
        ]);
        const playlistSize = playlist?.trackIds.length ?? 0;
        seenRef.current =
          seen.size > Math.max(2, playlistSize - 1)
            ? [next.left.id, next.right.id]
            : [...seen];
      } else {
        seenRef.current = isMixed
          ? [next.left.id, next.right.id]
          : [...seenRef.current, next.right.id];
      }
      setRevealed(null);
      setOutcome(null);
      setFly(null);
      setPhase("idle");
      setRoundNumber((value) => value + 1);
    } catch (err) {
      if (runIdRef.current !== runId) return;
      setPhase("idle");
      setRevealed(null);
      setOutcome(null);
      setError(err instanceof Error ? err.message : "Ошибка ответа");
    }
  }

  const restart = () => setNonce((value) => value + 1);
  const canGuess =
    Boolean(round) && phase === "idle" && !loading && !gameOver && !advanceFailed;

  return (
    <div className="shell pb-12 pt-4 sm:pb-10 sm:pt-9">
      <section className="flex flex-col gap-6 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: "var(--theme-accent)" }}
            />
            <p className="eyebrow">
              {isPlaylist
                ? "Свой плейлист"
                : isArtistMode
                  ? "Угадай артиста"
                  : "Выше или ниже"}
            </p>
            <span
              className="rounded-full border px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em]"
              style={{
                borderColor: "var(--theme-accent-border)",
                background: "var(--theme-accent-soft)",
                color: "var(--theme-accent)",
              }}
            >
              {isPlaylist ? "Плейлист" : meta.label}
            </span>
            {isPlaylist && playlist ? (
              <span className="max-w-[220px] truncate rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/65">
                {playlist.name}
              </span>
            ) : null}
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">
              {kindMeta.label}
            </span>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/45">
              {modeMeta.label}
            </span>
          </div>

          <h1 className="mt-3 font-display text-[clamp(30px,8vw,72px)] font-black italic leading-[0.9] tracking-[-0.04em]">
            <span className="text-spotify">БОЛЬШЕ</span>
            <span className="text-white/30">/</span>
            <span className="text-lower">меньше</span>
          </h1>

          <p className="mt-3 max-w-[680px] text-[14px] leading-relaxed text-white/55 sm:text-[15px]">
            {isPlaylist
              ? `Игра по своему набору: ${playlist?.trackIds.length ?? 0} треков. Раунды случайные, треки могут повторяться, а рекорд хранится на устройстве и не идёт в общий рейтинг.`
              : isArtistMode
                ? "Угадайте, у какого артиста больше прослушиваний."
                : "Угадайте, где значение выше."}{" "}
            {isMarathon
              ? `Марафон: ${rounds} раундов и ${lives} жизней.`
              : "Одна ошибка завершает серию."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 xl:justify-end">
          <StatBadge
            label={isMarathon ? "Счёт" : "Серия"}
            value={score}
            accent="var(--theme-accent)"
            icon={<AudioLines size={18} />}
          />
          <StatBadge
            label="Рекорд"
            value={displayBest}
            accent="#ffb800"
            icon={<span className="text-[14px]">◆</span>}
          />
          {isMarathon ? (
            <>
              <StatBadge
                label={`Раунд / ${rounds}`}
                value={roundNumber}
                accent="#b06bff"
                icon={<CalendarDays size={18} />}
              />
              <StatBadge
                label="Жизни"
                value={livesLeft}
                accent="#ff2a4b"
                icon={<Heart size={18} fill="currentColor" />}
              />
            </>
          ) : null}
        </div>
      </section>

      <div className="mt-7">
        {daily ? (
          <div className="flex items-center justify-between gap-3 rounded-[22px] border border-spotify/30 bg-[#0c0e12]/85 p-3.5 backdrop-blur-md sm:p-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-spotify/15 text-spotify">
                <CalendarDays size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold text-white">
                  Игра дня · {formatDayKey(daily)}
                </p>
                <p className="truncate text-[11px] text-white/45">{meta.label}</p>
              </div>
            </div>
            <Link
              href="/"
              className="btn h-10 shrink-0 rounded-full bg-white/[0.08] px-4 text-[12px] font-semibold text-white hover:bg-white/[0.14] active:scale-95 sm:h-9"
            >
              В меню
            </Link>
          </div>
        ) : isPlaylist ? (
          <div className="flex flex-col gap-3 rounded-[22px] border border-[#b06bff]/25 bg-[#0c0e12]/85 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#b06bff]/15 text-[#c89bff]">
                <ListMusic size={18} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-bold text-white">
                  {playlist?.name}
                </p>
                <p className="text-[11px] text-white/45">
                  {playlist?.trackIds.length ?? 0} треков · свой набор · рекорд
                  хранится на этом устройстве
                </p>
              </div>
            </div>
            <Link
              href="/playlists"
              className="btn h-10 shrink-0 rounded-full bg-white/[0.08] px-4 text-[12px] font-semibold text-white hover:bg-white/[0.14] active:scale-95 sm:h-9"
            >
              К плейлистам
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <CategoryTabs
                value={feed}
                onChange={(next) => {
                  if (next === feed) return;
                  setFeed(next);
                }}
              />
            </div>
            <Link
              href="/modes"
              className="btn h-11 shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 text-[12px] font-semibold text-white/65 hover:border-white/[0.16] hover:text-white"
            >
              <Settings2 size={15} />
              Настроить режим
            </Link>
          </div>
        )}
      </div>

      <section className="mt-5 rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-3.5 backdrop-blur-md sm:mt-6 sm:rounded-[32px] sm:p-7">
        {error ? (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-[13px] text-red-200">
            <div className="flex min-w-0 items-center gap-2">
              <CircleAlert size={16} className="shrink-0" />
              <span className="min-w-0">{error}</span>
            </div>
            <button
              type="button"
              onClick={restart}
              className="btn h-9 shrink-0 rounded-full bg-red-500/20 px-3 text-[11px] text-white hover:bg-red-500/30 active:scale-95"
            >
              <RotateCcw size={12} />
              Повторить
            </button>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-4 [--card-h:clamp(290px,40vh,400px)] md:grid-cols-[1fr_auto_1fr] md:gap-6 md:[--card-h:clamp(420px,56vh,540px)]">
          <div
            ref={leftRef}
            className={clsx(
              "transition-all duration-500",
              phase === "won" && "pointer-events-none -translate-y-2 opacity-0 md:-translate-x-3",
            )}
          >
            {loading || !round ? (
              <CardSkeleton />
            ) : (
              <TrackCard
                key={round.left.id}
                track={round.left}
                value={round.left.streams}
                mode="open"
                index="01"
              />
            )}
          </div>

          <div className="flex items-center justify-center gap-3 md:h-[var(--card-h)] md:flex-col md:gap-0">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent md:h-auto md:w-px md:flex-1 md:bg-gradient-to-b" />
            <span
              className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/[0.12] bg-[#14161c] font-display text-[12px] font-black tracking-wider shadow-xl"
              style={{ color: "var(--theme-accent)" }}
            >
              VS
            </span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent via-white/10 to-transparent md:h-auto md:w-px md:flex-1 md:bg-gradient-to-b" />
          </div>

          <div>
            <div
              ref={rightRef}
              style={
                phase === "won" && fly
                  ? {
                      transform: `translate3d(${fly.dx}px, ${fly.dy}px, 0)`,
                      transition: "transform 700ms cubic-bezier(0.2, 1, 0.3, 1)",
                    }
                  : undefined
              }
              className={clsx("relative", phase === "won" && "z-30")}
            >
              {loading || !round ? (
                <CardSkeleton />
              ) : (
                <TrackCard
                  key={round.right.id}
                  track={round.right}
                  value={revealed?.streams}
                  mode={revealed ? "revealed" : "hidden"}
                  index="02"
                  animateCount={Boolean(revealed)}
                />
              )}
            </div>

            <div
              className={clsx(
                "mt-3.5 grid grid-cols-2 gap-3 transition-opacity duration-300",
                (phase === "won" || phase === "lost") && "pointer-events-none opacity-0",
              )}
            >
              <button
                type="button"
                onClick={() => void handleGuess("HIGHER")}
                disabled={!canGuess}
                className="group relative flex h-[62px] items-center justify-center gap-2.5 rounded-[22px] bg-[#1df76e] text-[15px] font-black uppercase tracking-[0.1em] text-[#04170c] shadow-[0_8px_30px_-6px_rgba(29,247,110,0.55)] transition-all hover:scale-[1.02] hover:bg-[#2eff7d] active:scale-[0.98] disabled:opacity-40 sm:h-[68px]"
              >
                <ArrowUp size={20} strokeWidth={3} className="transition group-hover:-translate-y-1" />
                Больше
              </button>

              <button
                type="button"
                onClick={() => void handleGuess("LOWER")}
                disabled={!canGuess}
                className="group relative flex h-[62px] items-center justify-center gap-2.5 rounded-[22px] bg-[#ff2a4b] text-[15px] font-black uppercase tracking-[0.1em] text-white shadow-[0_8px_30px_-6px_rgba(255,42,75,0.55)] transition-all hover:scale-[1.02] hover:bg-[#ff3b59] active:scale-[0.98] disabled:opacity-40 sm:h-[68px]"
              >
                <ArrowDown size={20} strokeWidth={3} className="transition group-hover:translate-y-1" />
                Меньше
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4 text-[12px] text-white/50 sm:mt-5">
          <div>
            {phase === "revealing" ? (
              <span className="inline-flex items-center gap-2 text-white/70">
                <Loader2 size={13} className="animate-spin" />
                Сверяем числа…
              </span>
            ) : outcome === "win" ? (
              <span className="font-bold text-spotify">
                Верно! {isMarathon ? "Счёт +1" : "Серия +1"}
              </span>
            ) : outcome === "lose" ? (
              <span className="flex flex-wrap items-center gap-2 font-bold text-[#ff2a4b]">
                <span>
                  Мимо! Правильный ответ был:{" "}
                  {lastResult?.answer === "HIGHER" ? "больше" : "меньше"}
                </span>
                {isMarathon && livesLeft > 0 ? (
                  <span className="font-normal text-white/45">
                    Осталось жизней: {livesLeft}
                  </span>
                ) : null}
              </span>
            ) : (
              <span>
                {isArtistMode
                  ? "У какого артиста значение выше?"
                  : "Выберите направление"}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const next = toggleMuted();
              setMuted(next);
              if (!next) playClick();
            }}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/[0.05] px-3 py-2 text-[11px] text-white/60 hover:text-white active:scale-95"
          >
            {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            <span>{muted ? "Звук выкл" : "Звук вкл"}</span>
          </button>
        </div>
      </section>

      <GameOver
        open={gameOver}
        score={score}
        best={displayBest}
        isNewRecord={isNewRecord}
        result={lastResult}
        saveState={saveState}
        mode={mode}
        completed={endReason === "completed"}
        rounds={rounds}
        onRestart={restart}
        backHref={isPlaylist ? "/playlists" : "/modes"}
        backLabel={isPlaylist ? "Плейлисты" : "Режимы"}
      />
    </div>
  );
}
