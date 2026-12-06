import { ACTIVE_CATEGORIES, CATEGORY_META, type Category } from "@/lib/categories";

export const GAME_FEEDS = ["SPOTIFY", "YANDEX", "MIX"] as const;
export type GameFeed = (typeof GAME_FEEDS)[number];

/** Feeds available in the regular solo/modes flow. MIX stays reserved for playlists and online. */
export const SOLO_FEEDS = ["SPOTIFY", "YANDEX"] as const;
export type SoloFeed = (typeof SOLO_FEEDS)[number];

export const GAME_KINDS = ["TRACKS", "ARTISTS"] as const;
export type GameKind = (typeof GAME_KINDS)[number];

export const GAME_MODES = ["SURVIVAL", "MARATHON"] as const;
export type GameMode = (typeof GAME_MODES)[number];

export const MARATHON_ROUND_OPTIONS = [10, 20, 30] as const;
export const MARATHON_LIFE_OPTIONS = [1, 3, 5] as const;

export type GameConfig = {
  feed: GameFeed;
  kind: GameKind;
  mode: GameMode;
  rounds: number;
  lives: number;
};

export type GamePreferences = {
  config: GameConfig;
  animations: boolean;
};

export const GAME_SETTINGS_KEY = "hol:settings:v2";

export const DEFAULT_GAME_CONFIG: GameConfig = {
  feed: "SPOTIFY",
  kind: "TRACKS",
  mode: "SURVIVAL",
  rounds: 20,
  lives: 3,
};

export const DEFAULT_GAME_PREFERENCES: GamePreferences = {
  config: DEFAULT_GAME_CONFIG,
  animations: true,
};

type FeedMeta = {
  label: string;
  shortLabel: string;
  hint: string;
  accent: string;
  accentSoft: string;
  glow: string;
  btnText: string;
};

export const FEED_META: Record<GameFeed, FeedMeta> = {
  SPOTIFY: {
    label: "Spotify",
    shortLabel: "Стримы треков",
    hint: "Глобальные стримы и суммарная популярность артистов",
    accent: CATEGORY_META.SPOTIFY.accent,
    accentSoft: "rgba(29, 247, 110, 0.22)",
    glow: "rgba(29, 247, 110, 0.55)",
    btnText: "#04170c",
  },
  YANDEX: {
    label: "Яндекс Музыка",
    shortLabel: "Слушатели",
    hint: "Месячная аудитория артистов и треки каталога",
    accent: CATEGORY_META.YANDEX.accent,
    accentSoft: "rgba(255, 184, 0, 0.22)",
    glow: "rgba(255, 184, 0, 0.55)",
    btnText: "#000000",
  },
  MIX: {
    label: "Микс",
    shortLabel: "Spotify + Яндекс",
    hint: "Раунды из обеих платформ; числа сравниваются внутри одной платформы",
    accent: "#b06bff",
    accentSoft: "rgba(176, 107, 255, 0.22)",
    glow: "rgba(176, 107, 255, 0.55)",
    btnText: "#12061c",
  },
};

export const GAME_KIND_META: Record<
  GameKind,
  { label: string; shortLabel: string; hint: string }
> = {
  TRACKS: {
    label: "Треки",
    shortLabel: "Трек против трека",
    hint: "Угадайте, у какого трека больше стримов или слушателей.",
  },
  ARTISTS: {
    label: "Артисты",
    shortLabel: "Артист против артиста",
    hint: "Сравните суммарные стримы артистов Spotify или их аудиторию в Яндексе.",
  },
};

export const GAME_MODE_META: Record<
  GameMode,
  { label: string; shortLabel: string; hint: string }
> = {
  SURVIVAL: {
    label: "До поражения",
    shortLabel: "Одна ошибка — конец",
    hint: "Классическая бесконечная серия: каждая ошибка завершает забег.",
  },
  MARATHON: {
    label: "Марафон",
    shortLabel: "Дистанция с жизнями",
    hint: "Фиксированное число раундов и запас жизней. Ошибки не обрывают забег сразу.",
  },
};

export function isGameFeed(value: unknown): value is GameFeed {
  return value === "SPOTIFY" || value === "YANDEX" || value === "MIX";
}

export function isSoloFeed(value: unknown): value is SoloFeed {
  return value === "SPOTIFY" || value === "YANDEX";
}

export function isGameKind(value: unknown): value is GameKind {
  return value === "TRACKS" || value === "ARTISTS";
}

export function isGameMode(value: unknown): value is GameMode {
  return value === "SURVIVAL" || value === "MARATHON";
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function numericOption(
  value: string | undefined,
  options: readonly number[],
  fallback: number,
): number {
  const parsed = Number(value);
  return options.includes(parsed) ? parsed : fallback;
}

export type SearchParamsLike = Record<string, string | string[] | undefined>;

export function gameConfigFromParams(params: SearchParamsLike): GameConfig {
  const legacyCategory = firstValue(params.category);
  const feedParam = firstValue(params.feed) ?? legacyCategory;

  return {
    feed: isSoloFeed(feedParam) ? feedParam : DEFAULT_GAME_CONFIG.feed,
    kind: isGameKind(firstValue(params.kind))
      ? (firstValue(params.kind) as GameKind)
      : DEFAULT_GAME_CONFIG.kind,
    mode: isGameMode(firstValue(params.mode))
      ? (firstValue(params.mode) as GameMode)
      : DEFAULT_GAME_CONFIG.mode,
    rounds: numericOption(
      firstValue(params.rounds),
      MARATHON_ROUND_OPTIONS,
      DEFAULT_GAME_CONFIG.rounds,
    ),
    lives: numericOption(
      firstValue(params.lives),
      MARATHON_LIFE_OPTIONS,
      DEFAULT_GAME_CONFIG.lives,
    ),
  };
}

export function gameConfigToSearchParams(config: GameConfig): URLSearchParams {
  return new URLSearchParams({
    feed: config.feed,
    kind: config.kind,
    mode: config.mode,
    rounds: String(config.rounds),
    lives: String(config.lives),
  });
}

export function gameConfigToQuery(config: GameConfig): string {
  return gameConfigToSearchParams(config).toString();
}

export function gameConfigHref(config: GameConfig): string {
  return `/solo?${gameConfigToQuery(config)}`;
}

export function feedSourceCategory(feed: GameFeed): Category | null {
  return feed === "MIX" ? null : feed;
}

export function randomSourceCategory(): Category {
  return ACTIVE_CATEGORIES[Math.floor(Math.random() * ACTIVE_CATEGORIES.length)];
}

export function readGamePreferences(): GamePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GAME_SETTINGS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GamePreferences>;
    const config = parsed.config;
    if (!config) return null;

    return {
      animations: parsed.animations !== false,
      config: {
        feed: isSoloFeed(config.feed) ? config.feed : DEFAULT_GAME_CONFIG.feed,
        kind: isGameKind(config.kind) ? config.kind : DEFAULT_GAME_CONFIG.kind,
        mode: isGameMode(config.mode) ? config.mode : DEFAULT_GAME_CONFIG.mode,
        rounds: numericOption(
          String(config.rounds),
          MARATHON_ROUND_OPTIONS,
          DEFAULT_GAME_CONFIG.rounds,
        ),
        lives: numericOption(
          String(config.lives),
          MARATHON_LIFE_OPTIONS,
          DEFAULT_GAME_CONFIG.lives,
        ),
      },
    };
  } catch {
    return null;
  }
}

export function writeGamePreferences(preferences: GamePreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GAME_SETTINGS_KEY, JSON.stringify(preferences));
  } catch {
    /* private mode — preferences simply won't persist */
  }
}

export function applyMotionPreference(animations: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.motion = animations ? "on" : "off";
}
