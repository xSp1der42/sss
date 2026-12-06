export const ACTIVE_CATEGORIES = ["SPOTIFY", "YANDEX"] as const;

export type Category = (typeof ACTIVE_CATEGORIES)[number];

export type LockedCategory = "MOVIES" | "SERIES" | "YOUTUBE";

export type CategoryTab = Category | LockedCategory;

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

export const LOCKED_TABS: Array<{ id: LockedCategory; label: string }> = [
  { id: "MOVIES", label: "Фильмы" },
  { id: "SERIES", label: "Сериалы" },
  { id: "YOUTUBE", label: "YouTube Видео" },
];

export const LOCKED_COPY: Record<LockedCategory, { title: string; text: string }> = {
  MOVIES: {
    title: "Фильмы — скоро",
    text: "Сравнение кассовых сборов и зрительских оценок уже в разработке. Категория откроется вместе со следующим обновлением базы.",
  },
  SERIES: {
    title: "Сериалы — скоро",
    text: "Готовим базу просмотров и рейтингов сериалов. Пока можно тренироваться на Spotify и Яндекс Музыке.",
  },
  YOUTUBE: {
    title: "YouTube Видео — скоро",
    text: "Считаем просмотры и готовим самую узнаваемую подборку видео. Категория появится в следующем релизе.",
  },
};

export function isCategory(value: unknown): value is Category {
  return value === "SPOTIFY" || value === "YANDEX";
}
