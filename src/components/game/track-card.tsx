"use client";

import { useState } from "react";
import {
  ArrowUpRight,
  Lock,
  Pause,
  Play,
  Unlock,
} from "lucide-react";
import clsx from "clsx";

import { AnimatedNumber } from "@/components/game/counter";
import { CATEGORY_META } from "@/lib/categories";
import { formatCompact, formatNumber } from "@/lib/format";
import type { PublicTrack } from "@/lib/types";

type CardMode = "open" | "hidden" | "revealed";

export function TrackCard({
  track,
  value,
  mode,
  index,
  animateCount = false,
}: {
  track: PublicTrack;
  value?: number;
  mode: CardMode;
  index: string;
  animateCount?: boolean;
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const meta = CATEGORY_META[track.category];
  const previewPlatformId = track.previewPlatformId ?? track.platformId ?? null;
  const embedSrc = previewPlatformId
    ? track.category === "SPOTIFY"
      ? `https://open.spotify.com/embed/track/${encodeURIComponent(previewPlatformId)}?utm_source=generator&theme=0`
      : `https://music.yandex.ru/iframe/track/${encodeURIComponent(previewPlatformId)}/`
    : null;
  const hasValue = typeof value === "number" && Number.isFinite(value);
  const isArtist = track.kind === "ARTIST";
  const metricLabel = isArtist
    ? track.category === "YANDEX"
      ? "Слушатели артиста в месяц"
      : "Суммарные стримы артиста"
    : meta.metric;

  return (
    <article className="relative h-[var(--card-h)] overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0c0e12] shadow-2xl">
      {/* Обложка трека */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={track.coverUrl}
        alt=""
        referrerPolicy="no-referrer"
        className={clsx(
          "absolute inset-0 h-full w-full object-cover transition duration-1000",
          mode === "hidden"
            ? "scale-105 opacity-20 blur-[3px] saturate-[0.3]"
            : "scale-100 opacity-60"
        )}
      />

      <div className="absolute inset-0 bg-gradient-to-t from-[#050607] via-black/40 to-black/20" />

      {/* Знак вопроса на скрытой карточке */}
      {mode === "hidden" ? (
        <span
          aria-hidden
          className="pointer-events-none absolute -right-4 top-1/2 -translate-y-1/2 select-none font-display text-[160px] font-black text-white/[0.03] sm:text-[220px]"
        >
          ?
        </span>
      ) : null}

      <div className="relative flex h-full flex-col justify-between p-4 sm:p-8">
        {/* Верхняя плашка */}
        <div className="flex items-start justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-black/50 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: meta.accent }}
            />
            {meta.label}
          </span>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-white/40">
              {mode === "hidden" ? <Lock size={12} /> : <Unlock size={12} />}
              {index}
            </span>
            {embedSrc ? (
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setPreviewOpen((current) => !current);
                }}
                aria-label={previewOpen ? "Остановить превью" : "Прослушать отрывок"}
                title={previewOpen ? "Скрыть плеер" : "Прослушать"}
                className="grid h-10 w-10 place-items-center rounded-full border border-white/[0.15] bg-black/55 text-white backdrop-blur-md transition hover:bg-black/75 active:scale-95 sm:h-9 sm:w-9"
              >
                {previewOpen ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
              </button>
            ) : null}
          </div>
        </div>

        {/* Название и число */}
        <div>
          <div>
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-white/50">
              {isArtist ? "Исполнитель" : track.artist}
            </span>
            <h2 className="mt-1 line-clamp-2 text-[21px] font-bold leading-tight text-white sm:text-[26px] xl:text-[30px]">
              {track.title}
            </h2>
            {track.subtitle ? (
              <p className="mt-1.5 line-clamp-1 text-[11px] text-white/40">
                {track.subtitle}
              </p>
            ) : null}
          </div>

          <div className="my-3 h-px w-full bg-white/[0.08] sm:my-4" />

          <div>
            {mode === "hidden" || !hasValue ? (
              <div>
                <p className="font-mono text-[clamp(32px,5.5vw,48px)] font-black text-white/20">
                  •••••••••
                </p>
                <p className="mt-1 text-[11px] font-bold uppercase tracking-wider text-white/40">
                  Нажмите «Больше» или «Меньше»
                </p>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-[clamp(34px,6vw,54px)] font-black leading-none text-white tabular">
                    {animateCount ? (
                      <AnimatedNumber target={value} active />
                    ) : (
                      formatNumber(value)
                    )}
                  </span>
                  <span className="font-mono text-[13px] text-white/45">
                    ≈ {formatCompact(value)}
                  </span>
                </div>
                <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-white/45">
                  {metricLabel}
                </p>
              </div>
            )}
          </div>
          {previewOpen && embedSrc ? (
            <div className="mt-3">
              <iframe
                src={embedSrc}
                title={`Превью: ${track.title}`}
                className="w-full rounded-xl border-0"
                style={{ height: track.category === "SPOTIFY" ? 80 : 100 }}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
              />
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
