export const ACTIVE_CATEGORIES = ["SPOTIFY", "YANDEX"] as const;

export type Category = (typeof ACTIVE_CATEGORIES)[number];

type CategoryMeta = {
  id: Category;
  label: string;
  shortLabel: string;
  metric: string;
  metricHint: string;
  unit: string;
  accent: string;
  accentSoft: string;
  source: string;
};

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  SPOTIFY: {
    id: "SPOTIFY",
    label: "Spotify",
    shortLabel: "Стримы",
    metric: "Стримы",
    metricHint: "Суммарные стримы трека в глобальном чарте Spotify",
    unit: "стримов",
    accent: "#1df76e",
    accentSoft: "rgba(29, 247, 110, 0.14)",
    source: "Spotify Charts · обновляется ежедневно",
  },
  YANDEX: {
    id: "YANDEX",
    label: "Яндекс Музыка",
    shortLabel: "Слушатели",
    metric: "Слушатели в месяц",
    metricHint: "Ежемесячная аудитория артиста по публичной статистике Яндекс Музыки",
    unit: "слушателей",
    accent: "#ffb800",
    accentSoft: "rgba(255, 184, 0, 0.14)",
    source: "Яндекс Музыка · статистика артиста",
  },
};

export function isCategory(value: unknown): value is Category {
  return value === "SPOTIFY" || value === "YANDEX";
}
