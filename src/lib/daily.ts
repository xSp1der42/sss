import { ACTIVE_CATEGORIES, type Category } from "@/lib/categories";

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Date key in UTC, e.g. "2026-12-02". */
export function getDayKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function isDayKey(value: unknown): value is string {
  if (typeof value !== "string" || !DAY_PATTERN.test(value)) return false;
  return Number.isFinite(Date.parse(`${value}T00:00:00.000Z`));
}

/** A daily game can be replayed for today or earlier days, but not the future. */
export function isPlayableDayKey(value: unknown): value is string {
  return isDayKey(value) && value <= getDayKey();
}

export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Category of the day — rotates pseudo-randomly and stays the same for everyone. */
export function dailyCategory(dayKey: string): Category {
  const index = hashString(`${dayKey}:category`) % ACTIVE_CATEGORIES.length;
  return ACTIVE_CATEGORIES[index];
}

/** Stable seed for a day/category pair, used for deterministic track picks. */
export function dailySeed(dayKey: string, category: Category): number {
  return hashString(`${dayKey}:${category}:round`);
}

export function formatDayKey(dayKey: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${dayKey}T00:00:00.000Z`));
}
