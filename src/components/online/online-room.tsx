"use client";

import { Check, Copy, LogOut, Play, Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";

import { TrackCard } from "@/components/game/track-card";
import { FEED_META, GAME_KIND_META, GAME_MODE_META } from "@/lib/game-config";
import type { OnlineRoom } from "@/lib/online-room-store";

type PlayerIdentity = { id: string; name: string };

export function OnlineRoom({
  code,
  identity,
  onLeave,
}: {
  code: string;
  identity: PlayerIdentity;
  onLeave: () => void;
}) {
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  async function poll() {
    try {
      const res = await fetch(`/api/online/rooms/${code}?t=${Date.now()}`, {
        cache: "no-store",
      });
      const data = (await res.json()) as { room?: OnlineRoom; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Ошибка комнаты");
      setRoom(data.room ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сети");
    }
  }

  useEffect(() => {
    void poll();
    pollRef.current = setInterval(() => {
      void poll();
      setNow(Date.now());
    }, 1200);
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const isHost = room?.hostId === identity.id;
  const me = room?.players.find((p) => p.id === identity.id);
  const feedMeta = room ? FEED_META[room.config.feed] : null;

  async function start() {
    try {
      const res = await fetch(`/api/online/rooms/${code}/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hostId: identity.id }),
      });
      const data = (await res.json()) as { room?: OnlineRoom; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Не удалось начать");
      setRoom(data.room ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
    }
  }

  async function answer(guess: "HIGHER" | "LOWER") {
    if (submitting || me?.answered) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/online/rooms/${code}/answer`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId: identity.id, guess }),
      });
      const data = (await res.json()) as { room?: OnlineRoom; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Ошибка ответа");
      setRoom(data.room ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyLink() {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/online?room=${code}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  if (!room) {
    return (
      <div className="shell pb-12 pt-5 sm:pb-14 sm:pt-7">
        <p className="text-white/50">{error ?? "Загрузка комнаты…"}</p>
      </div>
    );
  }

  // Finished
  if (room.status === "finished") {
    const sorted = [...room.players].sort((a, b) => b.score - a.score);
    return (
      <div className="shell pb-12 pt-5 sm:pb-14 sm:pt-7">
        <h1 className="font-display text-[clamp(32px,5vw,58px)] font-black italic text-white">
          Игра завершена
        </h1>
        <div className="mt-6 space-y-2">
          {sorted.map((player, index) => (
            <div
              key={player.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-4 py-3"
            >
              <span className="min-w-0 truncate text-white">
                {index + 1}. {player.name}
                {player.id === identity.id ? " (вы)" : ""}
              </span>
              <span className="shrink-0 font-mono text-white">{player.score}</span>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="btn mt-6 h-10 rounded-full bg-white/[0.06] px-5 text-[12px] font-semibold text-white"
        >
          <LogOut size={14} /> Выйти
        </button>
      </div>
    );
  }

  // Lobby
  if (room.status === "lobby") {
    return (
      <div className="shell pb-12 pt-5 sm:pb-14 sm:pt-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow flex items-center gap-2">
              <Users size={11} /> Онлайн-комната
            </p>
            <h1 className="mt-2 font-display text-[clamp(32px,5vw,58px)] font-black italic text-white">
              Код: {room.code}
            </h1>
            <p className="mt-2 text-[13px] text-white/45">
              {FEED_META[room.config.feed].label} ·{" "}
              {GAME_KIND_META[room.config.kind].label} ·{" "}
              {GAME_MODE_META[room.config.mode].label} ·{" "}
              {room.config.roundTime} сек/раунд · до {room.config.rounds === 10 && room.config.mode === "MARATHON" ? room.config.rounds : room.config.mode === "MARATHON" ? room.config.rounds : "∞"} раундов
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyLink()}
            className="btn h-11 shrink-0 rounded-full bg-white/[0.06] px-4 text-[12px] font-semibold text-white active:scale-95 sm:h-10"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Скопировано" : "Ссылка"}
          </button>
        </div>

        <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5">
            <p className="text-[15px] font-bold text-white">
              Игроки ({room.players.length}/10)
            </p>
            <div className="mt-3 space-y-2">
              {room.players.map((player) => (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3"
                >
                  <span className="min-w-0 truncate text-white">
                    {player.name}
                    {player.id === identity.id ? " (вы)" : ""}
                    {player.id === room.hostId ? " · хост" : ""}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <aside className="space-y-3">
            {isHost ? (
              <button
                type="button"
                onClick={() => void start()}
                disabled={room.players.length < 2}
                className="btn h-12 w-full rounded-full bg-[#b06bff] text-[13px] font-black text-[#12061c] disabled:opacity-35"
              >
                <Play size={15} fill="currentColor" /> Начать игру
              </button>
            ) : (
              <p className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[12px] text-white/45">
                Ждём, пока хост начнёт игру…
              </p>
            )}
            <button
              type="button"
              onClick={onLeave}
              className="btn h-10 w-full rounded-full bg-white/[0.04] text-[12px] font-semibold text-white/55"
            >
              <LogOut size={14} /> Выйти из комнаты
            </button>
          </aside>
        </div>
        {error ? (
          <p className="mt-4 text-[12px] text-red-300">{error}</p>
        ) : null}
      </div>
    );
  }

  // Playing / Reveal
  const round = room.currentRound;
  const remaining = round ? Math.max(0, round.endsAt - now) : 0;
  const remainingSec = (remaining / 1000).toFixed(1);
  const revealLeft = room.revealEndsAt ? Math.max(0, room.revealEndsAt - now) : 0;

  if (!round) {
    return (
      <div className="shell pb-12 pt-5 sm:pb-14 sm:pt-7">
        <p className="text-white/50">Загрузка раунда…</p>
      </div>
    );
  }

  const canAnswer = room.status === "playing" && !me?.answered;

  return (
    <div className="shell pb-12 pt-5 sm:pb-10 sm:pt-6">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Раунд {round.index}</p>
          <h1 className="mt-2 font-display text-[clamp(28px,4vw,44px)] font-black italic text-white">
            {room.status === "reveal" ? "Результаты раунда" : "Угадайте: больше или меньше?"}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {room.status === "playing" ? (
            <div className="rounded-full border border-white/[0.1] bg-white/[0.05] px-4 py-2 font-mono text-[18px] font-black text-white">
              {remainingSec}с
            </div>
          ) : null}
          {room.status === "reveal" ? (
            <div className="rounded-full border border-white/[0.1] bg-white/[0.05] px-4 py-2 font-mono text-[14px] text-white/70">
              Следующий через {(revealLeft / 1000).toFixed(1)}с
            </div>
          ) : null}
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-4 [--card-h:clamp(260px,36vh,360px)] md:grid-cols-[1fr_auto_1fr] md:gap-6">
        <div>
          <TrackCard
            track={round.left}
            value={round.left.streams}
            mode="open"
            index="01"
          />
        </div>
        <div className="flex items-center justify-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl border border-white/[0.12] bg-[#14161c] font-display text-[12px] font-black tracking-wider text-white/60">
            VS
          </span>
        </div>
        <div>
          <TrackCard
            track={round.right}
            value={room.roundResult?.rightStreams}
            mode={room.roundResult ? "revealed" : "hidden"}
            index="02"
          />
        </div>
      </div>

      {room.status === "playing" ? (
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => void answer("HIGHER")}
            disabled={!canAnswer || submitting}
            className={clsx(
              "flex h-[58px] items-center justify-center gap-2 rounded-[20px] bg-[#1df76e] text-[14px] font-black uppercase tracking-[0.1em] text-[#04170c] transition disabled:opacity-40",
              me?.answered && "opacity-60",
            )}
          >
            Больше
          </button>
          <button
            type="button"
            onClick={() => void answer("LOWER")}
            disabled={!canAnswer || submitting}
            className={clsx(
              "flex h-[58px] items-center justify-center gap-2 rounded-[20px] bg-[#ff2a4b] text-[14px] font-black uppercase tracking-[0.1em] text-white transition disabled:opacity-40",
              me?.answered && "opacity-60",
            )}
          >
            Меньше
          </button>
        </div>
      ) : null}

      {me?.answered && room.status === "playing" ? (
        <p className="mt-3 text-center text-[12px] text-white/50">
          Ваш ответ: {me.guess === "HIGHER" ? "больше" : "меньше"}. Ждём остальных…
        </p>
      ) : null}
      {!me?.answered && room.status === "playing" && remaining <= 0 ? (
        <p className="mt-3 text-center text-[12px] text-white/50">
          Время вышло — ответ не засчитан.
        </p>
      ) : null}

      {/* Results table */}
      <div className="mt-6 rounded-[22px] border border-white/[0.08] bg-[#0c0e12]/80 p-4">
        <p className="text-[13px] font-bold text-white">Игроки</p>
        <div className="mt-3 space-y-2">
          {room.players.map((player) => {
            const pr = room.roundResult?.players.find((p) => p.id === player.id);
            return (
              <div
                key={player.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2"
              >
                <span className="min-w-0 truncate text-[13px] text-white">
                  {player.name}
                  {player.id === identity.id ? " (вы)" : ""}
                </span>
                <span className="flex shrink-0 items-center gap-2 sm:gap-3">
                  {room.status === "reveal" ? (
                    <span
                      className={clsx(
                        "text-[12px] font-bold",
                        pr?.correct ? "text-spotify" : "text-[#ff2a4b]",
                      )}
                    >
                      {pr
                        ? pr.correct
                          ? "Верно"
                          : player.answered
                            ? "Мимо"
                            : "Нет ответа"
                        : "—"}
                    </span>
                  ) : (
                    <span className="text-[11px] text-white/40">
                      {player.answered ? "Ответил" : "Думает…"}
                    </span>
                  )}
                  <span className="font-mono text-[13px] text-white">{player.score}</span>
                </span>
              </div>
            );
          })}
        </div>
        {room.roundResult ? (
          <p className="mt-3 text-[12px] text-white/50">
            Правильный ответ: {room.roundResult.answer === "HIGHER" ? "больше" : "меньше"} ·{" "}
            {room.roundResult.leftStreams} vs {room.roundResult.rightStreams}
          </p>
        ) : null}
      </div>

      {error ? <p className="mt-4 text-[12px] text-red-300">{error}</p> : null}
    </div>
  );
}
