"use client";

import { ArrowRight } from "lucide-react";
import clsx from "clsx";

export type CategoryId = "SPOTIFY" | "YANDEX";

export type CategoryItem = {
  id: CategoryId;
  label: string;
  hint: string;
  accent: string;
  accentSoft: string;
  glow: string;
  btnText: string;
  cardBg: string;
  cardBorder: string;
  icon: React.ReactNode;
};

export type CategoryCardItem = CategoryItem;

// 1. Иконка Spotify (зелёный круг с чёрными волнами)
function SpotifyIcon() {
  return (
    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#1df76e] text-black shadow-[0_0_16px_rgba(29,247,110,0.4)]">
      <svg viewBox="0 0 24 24" width={26} height={26} fill="currentColor" aria-hidden>
        <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.52 17.34c-.24.36-.66.48-1.02.24-2.82-1.74-6.36-2.1-10.56-1.14-.42.12-.78-.18-.9-.54-.12-.42.18-.78.54-.9 4.56-1.02 8.52-.6 11.64 1.32.42.18.48.66.3 1.02zm1.44-3.3c-.3.42-.84.6-1.26.3-3.24-1.98-8.16-2.58-11.94-1.38-.48.12-1.02-.12-1.14-.6-.12-.48.12-1.02.6-1.14C9.6 9.9 15 10.56 18.72 12.84c.36.18.54.78.24 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.3c-.6.18-1.2-.18-1.38-.72-.18-.6.18-1.2.72-1.38 4.26-1.26 11.28-1.02 15.72 1.62.54.3.72 1.02.42 1.56-.3.42-1.02.6-1.56.3z" />
      </svg>
    </div>
  );
}

// 2. Иконка Яндекс Музыки (фирменная жёлтая звезда)
function YandexIcon() {
  return (
    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-[#ffc700] drop-shadow-[0_0_12px_rgba(255,199,0,0.5)]">
      <svg viewBox="0 0 24 24" width={38} height={38} fill="currentColor" aria-hidden>
        <path d="M12 0l1.8 4.8 4.6-2.4-1.1 5 5 1.1-2.4 4.6 4.8 1.8-4.8 1.8 2.4 4.6-5 1.1 1.1 5-4.6-2.4L12 24l-1.8-4.8-4.6 2.4 1.1-5-5-1.1 2.4-4.6L0 12l4.8-1.8-2.4-4.6 5-1.1-1.1-5 4.6 2.4z" />
      </svg>
    </div>
  );
}

export const CATEGORIES: CategoryItem[] = [
  {
    id: "SPOTIFY",
    label: "Spotify",
    hint: "Стримы треков",
    accent: "#1df76e",
    accentSoft: "rgba(29, 247, 110, 0.22)",
    glow: "rgba(29, 247, 110, 0.55)",
    btnText: "#04170c",
    cardBg:
      "radial-gradient(100% 120% at 0% 50%, rgba(29, 247, 110, 0.28) 0%, rgba(10, 36, 20, 0.75) 50%, rgba(6, 12, 8, 0.95) 100%)",
    cardBorder: "rgba(29, 247, 110, 0.35)",
    icon: <SpotifyIcon />,
  },
  {
    id: "YANDEX",
    label: "Яндекс Музыка",
    hint: "Слушатели артистов",
    accent: "#ffb800",
    accentSoft: "rgba(255, 184, 0, 0.22)",
    glow: "rgba(255, 184, 0, 0.55)",
    btnText: "#000000",
    cardBg:
      "radial-gradient(100% 120% at 0% 50%, rgba(255, 184, 0, 0.28) 0%, rgba(46, 32, 5, 0.75) 50%, rgba(12, 10, 6, 0.95) 100%)",
    cardBorder: "rgba(255, 184, 0, 0.35)",
    icon: <YandexIcon />,
  },
];

export const CATEGORY_CARDS = CATEGORIES;

export function CategoryCards({
  activeCategory,
  onSelectCategory,
}: {
  activeCategory: CategoryId;
  onSelectCategory: (id: CategoryId) => void;
}) {
  return (
    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:gap-4">
      {CATEGORIES.map((cat) => {
        const isActive = activeCategory === cat.id;

        return (
          <button
            key={cat.id}
            type="button"
            onClick={() => onSelectCategory(cat.id)}
            aria-pressed={isActive}
            style={{
              background: cat.cardBg,
              borderColor: isActive ? cat.accent : cat.cardBorder,
              boxShadow: isActive
                ? `0 0 32px -4px ${cat.glow}, inset 0 0 0 1.5px ${cat.accent}`
                : `0 4px 20px -8px rgba(0, 0, 0, 0.6)`,
            }}
            className={clsx(
              "group relative flex h-[88px] xl:h-[94px] items-center justify-between rounded-[22px] border px-4 py-3 text-left transition-all duration-300",
              isActive ? "scale-[1.02]" : "hover:scale-[1.025]",
            )}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {cat.icon}

              <div className="min-w-0 pr-2">
                <p className="truncate text-[15px] xl:text-[16px] font-bold text-white leading-tight">
                  {cat.label}
                </p>
                <p className="mt-1 truncate text-[11px] xl:text-[12px] text-white/45 leading-tight">
                  {cat.hint}
                </p>
              </div>
            </div>

            <span
              style={{
                background: isActive ? cat.accent : "rgba(255, 255, 255, 0.08)",
                color: isActive ? cat.btnText : "rgba(255, 255, 255, 0.7)",
              }}
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors duration-300"
            >
              <ArrowRight size={14} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
