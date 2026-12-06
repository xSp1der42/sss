"use client";

import { AudioLines, Disc3, Layers } from "lucide-react";
import clsx from "clsx";

import { FEED_META, SOLO_FEEDS, type GameFeed } from "@/lib/game-config";

export function CategoryTabs({
  value,
  onChange,
}: {
  value: GameFeed;
  onChange: (feed: GameFeed) => void;
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto rounded-2xl border border-white/[0.07] bg-white/[0.02] p-1">
      {SOLO_FEEDS.map((id) => {
        const meta = FEED_META[id];
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            className={clsx(
              "group relative flex min-w-fit flex-1 items-center justify-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition sm:px-4",
              active
                ? "bg-[#17171c] text-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_8px_24px_-12px_rgba(0,0,0,0.9)]"
                : "text-white/40 hover:bg-white/[0.03] hover:text-white/70",
            )}
            aria-pressed={active}
          >
            <span
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full border transition"
              style={{
                borderColor: active ? `${meta.accent}55` : "rgba(255,255,255,0.08)",
                background: active ? meta.accentSoft : "transparent",
                color: active ? meta.accent : "rgba(255,255,255,0.35)",
              }}
            >
              {id === "SPOTIFY" ? (
                <AudioLines size={14} strokeWidth={1.9} />
              ) : id === "YANDEX" ? (
                <Disc3 size={14} strokeWidth={1.9} />
              ) : (
                <Layers size={14} strokeWidth={1.9} />
              )}
            </span>
            <span className="min-w-0">
              <span className="block whitespace-nowrap text-[13px] font-medium leading-tight">
                {meta.label}
              </span>
              <span className="mt-0.5 hidden whitespace-nowrap text-[9px] uppercase tracking-[0.14em] text-white/28 sm:block">
                {meta.shortLabel}
              </span>
            </span>
            {active ? (
              <span
                className="absolute inset-x-4 -bottom-px h-px"
                style={{
                  background: `linear-gradient(90deg, transparent, ${meta.accent}88, transparent)`,
                }}
              />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
