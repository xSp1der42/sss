import {
  MARATHON_LIFE_OPTIONS,
  type GameConfig,
  type GameMode,
} from "@/lib/game-config";

export const ONLINE_CONFIG_KEY = "hol:online:v1";

/** Round presets offered in online rooms. `UNLIMITED` maps to survival mode. */
export const ONLINE_ROUND_OPTIONS = [10, 50, 100] as const;
export type OnlineRoundChoice =
  | (typeof ONLINE_ROUND_OPTIONS)[number]
  | "UNLIMITED";

export const ONLINE_ROUND_CHOICES: readonly OnlineRoundChoice[] = [
  ...ONLINE_ROUND_OPTIONS,
  "UNLIMITED",
];

export const DEFAULT_ONLINE_CONFIG: GameConfig = {
  feed: "MIX",
  kind: "TRACKS",
  mode: "MARATHON",
  rounds: 10,
  lives: 3,
};

export function isOnlineRoundOption(value: number): boolean {
  return ONLINE_ROUND_OPTIONS.includes(
    value as (typeof ONLINE_ROUND_OPTIONS)[number],
  );
}

/** Which round preset the current config represents. */
export function onlineRoundChoice(config: GameConfig): OnlineRoundChoice {
  if (config.mode === "SURVIVAL") return "UNLIMITED";
  return isOnlineRoundOption(config.rounds)
    ? (config.rounds as OnlineRoundChoice)
    : 10;
}

/** Apply a round preset, switching the game mode when needed. */
export function applyOnlineRoundChoice(
  config: GameConfig,
  choice: OnlineRoundChoice,
): GameConfig {
  if (choice === "UNLIMITED") {
    return { ...config, mode: "SURVIVAL" as GameMode };
  }
  return { ...config, mode: "MARATHON" as GameMode, rounds: choice };
}

export function readOnlineConfig(): GameConfig {
  if (typeof window === "undefined") return DEFAULT_ONLINE_CONFIG;
  try {
    const raw = window.localStorage.getItem(ONLINE_CONFIG_KEY);
    if (!raw) return DEFAULT_ONLINE_CONFIG;
    const parsed = JSON.parse(raw) as Partial<GameConfig>;
    return {
      feed:
        parsed.feed === "SPOTIFY" ||
        parsed.feed === "YANDEX" ||
        parsed.feed === "MIX"
          ? parsed.feed
          : DEFAULT_ONLINE_CONFIG.feed,
      kind: parsed.kind === "ARTISTS" ? "ARTISTS" : "TRACKS",
      mode: parsed.mode === "SURVIVAL" ? "SURVIVAL" : "MARATHON",
      rounds: isOnlineRoundOption(Number(parsed.rounds))
        ? Number(parsed.rounds)
        : DEFAULT_ONLINE_CONFIG.rounds,
      lives: MARATHON_LIFE_OPTIONS.includes(Number(parsed.lives) as 1 | 3 | 5)
        ? Number(parsed.lives)
        : DEFAULT_ONLINE_CONFIG.lives,
    };
  } catch {
    return DEFAULT_ONLINE_CONFIG;
  }
}

export function writeOnlineConfig(config: GameConfig) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ONLINE_CONFIG_KEY, JSON.stringify(config));
  } catch {
    /* ignore */
  }
}
