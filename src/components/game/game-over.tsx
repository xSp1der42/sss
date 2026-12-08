"use client";

import { ArrowDown, ArrowUp, Flag, RotateCcw, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";

import { Modal } from "@/components/modal";
import { formatNumber, pluralGames } from "@/lib/format";
import type { GameMode } from "@/lib/game-config";
import type { LastResult } from "@/lib/types";

export type SaveState =
  | "idle"
  | "saving"
  | "saved"
  | "error"
  | "guest"
  | "local";

export function GameOver({
  open,
  score,
  best,
  isNewRecord,
  result,
  saveState,
  mode,
  completed,
  rounds,
  onRestart,
  backHref = "/modes",
  backLabel = "Режимы",
}: {
  open: boolean;
  score: number;
  best: number;
  isNewRecord: boolean;
  result: LastResult | null;
  saveState: SaveState;
  mode: GameMode;
  completed: boolean;
  rounds: number;
  onRestart: () => void;
  backHref?: string;
  backLabel?: string;
}) {
  const answerLabel = result?.answer === "HIGHER" ? "Больше" : "Меньше";
  const caption =
    mode === "MARATHON"
      ? completed
        ? `верных ответов из ${rounds}`
        : "верных ответов"
      : `${pluralGames(score)} подряд`;
  const title = completed
    ? "Марафон завершён"
    : mode === "MARATHON"
      ? "Марафон остановлен"
      : "Серия прервана";

  return (
    <Modal
      open={open}
      onClose={onRestart}
      eyebrow={completed ? "Дистанция пройдена" : "Game over"}
      title={title}
      hideClose
    >
      <div className="text-center">
        <p className="font-mono text-[64px] font-black leading-none text-white tabular sm:text-[84px]">
          {formatNumber(score)}
        </p>
        <p className="mt-2 text-[12px] font-bold uppercase tracking-[0.16em] text-white/40">
          {caption}
        </p>

        {isNewRecord ? (
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-yandex/30 bg-yandex/10 px-4 py-1.5 text-[12px] font-bold text-yandex">
            <Sparkles size={14} />
            Новый личный рекорд!
          </span>
        ) : completed ? (
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-spotify/30 bg-spotify/10 px-4 py-1.5 text-[12px] font-bold text-spotify">
            <Flag size={14} />
            Дистанция пройдена
          </span>
        ) : (
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-4 py-1.5 text-[12px] text-white/50">
            <Trophy size={14} />
            Рекорд: {formatNumber(best)}
          </span>
        )}
      </div>

      {result ? (
        <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 text-left">
          <p className="text-[10px] font-bold uppercase tracking-wider text-white/40">
            Правильный ответ
          </p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[11px] text-white/50">{result.rightArtist}</p>
              <p className="truncate text-[15px] font-bold text-white">{result.rightTitle}</p>
            </div>
            <p className="shrink-0 font-mono text-[16px] font-bold text-white">
              {formatNumber(result.rightStreams)}
            </p>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
            <span>Нужно было выбрать:</span>
            <span className="inline-flex items-center gap-1 font-bold text-spotify">
              {result.answer === "HIGHER" ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
              {answerLabel}
            </span>
          </div>
        </div>
      ) : null}

      {saveState === "saving" ? (
        <p className="mt-3 text-center text-[11px] text-white/35">Сохраняем результат…</p>
      ) : saveState === "saved" ? (
        <p className="mt-3 text-center text-[11px] text-spotify/70">Результат сохранён</p>
      ) : saveState === "local" ? (
        <p className="mt-3 text-center text-[11px] text-white/35">
          Рекорд плейлиста сохранён на этом устройстве
        </p>
      ) : saveState === "guest" ? (
        <p className="mt-3 text-center text-[11px] leading-relaxed text-white/35">
          Без аккаунта результат не сохраняется и не попадает в лидерборд.{" "}
          <Link
            href={`/login?callbackUrl=${encodeURIComponent(backHref)}`}
            className="font-semibold text-white/70 underline decoration-white/20 underline-offset-2 transition hover:text-white"
          >
            Войти
          </Link>
        </p>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onRestart}
          style={{
            background: "var(--button-gradient, var(--theme-accent))",
            color: "var(--button-text)",
            boxShadow: "0 8px 30px -4px var(--button-glow)",
          }}
          className="btn h-[48px] rounded-full text-[14px] font-black hover:brightness-110"
        >
          <RotateCcw size={16} />
          Ещё раз
        </button>
        <Link
          href={backHref}
          className="btn h-[48px] rounded-full bg-white/[0.08] text-[14px] font-bold text-white hover:bg-white/[0.14]"
        >
          {backLabel}
        </Link>
      </div>
    </Modal>
  );
}
