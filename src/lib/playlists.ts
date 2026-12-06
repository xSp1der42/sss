import type { Category } from "@/lib/categories";
import { isCategory } from "@/lib/categories";
import {
  MARATHON_LIFE_OPTIONS,
  MARATHON_ROUND_OPTIONS,
  isGameMode,
  type GameMode,
  type SearchParamsLike,
} from "@/lib/game-config";

export const PLAYLISTS_STORAGE_KEY = "hol:playlists:v1";
export const PLAYLIST_MAX_TRACKS = 100;
export const PLAYLIST_MIN_TRACKS = 2;
/** Cap for a combined set (several playlists in one online room). */
export const PLAYLIST_SHARE_MAX_TRACKS = 300;

export type PlaylistTrack = {
  id: string;
  title: string;
  artist: string;
  coverUrl: string;
  category: Category;
  streams: number;
  platformId?: string | null;
};

export type PlaylistSettings = {
  mode: GameMode;
  rounds: number;
  lives: number;
};

export type Playlist = {
  id: string;
  name: string;
  description: string;
  tracks: PlaylistTrack[];
  settings: PlaylistSettings;
  createdAt: number;
  updatedAt: number;
};

export const DEFAULT_PLAYLIST_SETTINGS: PlaylistSettings = {
  mode: "SURVIVAL",
  rounds: 20,
  lives: 3,
};

function makeId(): string {
  try {
    return `pl_${crypto.randomUUID()}`;
  } catch {
    return `pl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function numericOption(
  value: string | number | undefined,
  options: readonly number[],
  fallback: number,
): number {
  const parsed = Number(value);
  return options.includes(parsed) ? parsed : fallback;
}

export function sanitizePlaylistTrack(value: unknown): PlaylistTrack | null {
  if (!value || typeof value !== "object") return null;
  const track = value as Partial<PlaylistTrack>;
  if (
    typeof track.id !== "string" ||
    typeof track.title !== "string" ||
    typeof track.artist !== "string" ||
    typeof track.coverUrl !== "string" ||
    !isCategory(track.category) ||
    typeof track.streams !== "number" ||
    !Number.isFinite(track.streams)
  ) {
    return null;
  }

  return {
    id: track.id,
    title: track.title,
    artist: track.artist,
    coverUrl: track.coverUrl,
    category: track.category,
    streams: Math.max(0, Math.round(track.streams)),
    platformId:
      typeof track.platformId === "string" && track.platformId.trim().length > 0
        ? track.platformId
        : null,
  };
}

export function sanitizePlaylistSettings(value: unknown): PlaylistSettings {
  if (!value || typeof value !== "object") return DEFAULT_PLAYLIST_SETTINGS;
  const settings = value as Partial<PlaylistSettings>;

  return {
    mode: isGameMode(settings.mode) ? settings.mode : DEFAULT_PLAYLIST_SETTINGS.mode,
    rounds: numericOption(
      settings.rounds,
      MARATHON_ROUND_OPTIONS,
      DEFAULT_PLAYLIST_SETTINGS.rounds,
    ),
    lives: numericOption(
      settings.lives,
      MARATHON_LIFE_OPTIONS,
      DEFAULT_PLAYLIST_SETTINGS.lives,
    ),
  };
}

function sanitizePlaylist(value: unknown): Playlist | null {
  if (!value || typeof value !== "object") return null;
  const playlist = value as Partial<Playlist>;
  if (typeof playlist.id !== "string" || typeof playlist.name !== "string") {
    return null;
  }

  const seen = new Set<string>();
  const tracks: PlaylistTrack[] = [];
  for (const candidate of Array.isArray(playlist.tracks) ? playlist.tracks : []) {
    const track = sanitizePlaylistTrack(candidate);
    if (!track || seen.has(track.id)) continue;
    seen.add(track.id);
    tracks.push(track);
    if (tracks.length >= PLAYLIST_MAX_TRACKS) break;
  }

  const createdAt = Number(playlist.createdAt);
  const updatedAt = Number(playlist.updatedAt);

  return {
    id: playlist.id,
    name: playlist.name.slice(0, 80),
    description:
      typeof playlist.description === "string"
        ? playlist.description.slice(0, 280)
        : "",
    tracks,
    settings: sanitizePlaylistSettings(playlist.settings),
    createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : Date.now(),
  };
}

export function readPlaylists(): Playlist[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(PLAYLISTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(sanitizePlaylist)
      .filter((playlist): playlist is Playlist => playlist !== null)
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function writePlaylists(playlists: Playlist[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PLAYLISTS_STORAGE_KEY,
      JSON.stringify(playlists.slice(0, 200)),
    );
  } catch {
    /* private mode — playlists simply won't persist */
  }
}

export function upsertPlaylist(playlist: Playlist): Playlist[] {
  const current = readPlaylists();
  const next = [
    playlist,
    ...current.filter((item) => item.id !== playlist.id),
  ].sort((a, b) => b.updatedAt - a.updatedAt);
  writePlaylists(next);
  return next;
}

export function deletePlaylist(id: string): Playlist[] {
  const next = readPlaylists().filter((playlist) => playlist.id !== id);
  writePlaylists(next);
  return next;
}

export function createPlaylist(input?: {
  name?: string;
  description?: string;
  tracks?: PlaylistTrack[];
  settings?: PlaylistSettings;
}): Playlist {
  const now = Date.now();
  return {
    id: makeId(),
    name: input?.name?.trim().slice(0, 80) || "Мой плейлист",
    description: input?.description?.slice(0, 280) ?? "",
    tracks: (input?.tracks ?? []).slice(0, PLAYLIST_MAX_TRACKS),
    settings: sanitizePlaylistSettings(input?.settings),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Any playlist with at least two catalog tracks can be played. Rounds are
 * randomised and tracks may repeat, so a short playlist is still valid.
 * Round generation decides how to pair tracks (same platform first).
 */
export function playlistIsPlayable(tracks: PlaylistTrack[]): boolean {
  return tracks.length >= PLAYLIST_MIN_TRACKS;
}

export function playlistCategoryCounts(
  tracks: PlaylistTrack[],
): Record<Category, number> {
  const counts: Record<Category, number> = { SPOTIFY: 0, YANDEX: 0 };
  for (const track of tracks) counts[track.category] += 1;
  return counts;
}

/** Stable, compact fingerprint so a shared playlist keeps the same record. */
export function playlistFingerprint(trackIds: string[]): string {
  const sorted = [...new Set(trackIds)].sort();
  let hash = 2166136261;
  for (const id of sorted) {
    for (let index = 0; index < id.length; index += 1) {
      hash ^= id.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    hash ^= 44;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function parsePlaylistIds(value: string | string[] | undefined): string[] {
  const raw = Array.isArray(value) ? value.join(",") : (value ?? "");
  return [
    ...new Set(
      raw
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ].slice(0, PLAYLIST_MAX_TRACKS);
}

export function playlistSettingsFromParams(
  params: SearchParamsLike,
): PlaylistSettings {
  const rounds = numericOption(
    firstValue(params.rounds),
    MARATHON_ROUND_OPTIONS,
    DEFAULT_PLAYLIST_SETTINGS.rounds,
  );
  const lives = numericOption(
    firstValue(params.lives),
    MARATHON_LIFE_OPTIONS,
    DEFAULT_PLAYLIST_SETTINGS.lives,
  );

  return {
    mode: isGameMode(firstValue(params.mode))
      ? (firstValue(params.mode) as GameMode)
      : DEFAULT_PLAYLIST_SETTINGS.mode,
    rounds,
    lives,
  };
}

export function playlistShareParams(
  playlist: Pick<Playlist, "name" | "tracks" | "settings">,
): URLSearchParams {
  const params = new URLSearchParams();
  params.set("ids", playlist.tracks.map((track) => track.id).join(","));
  params.set("name", playlist.name);
  params.set("mode", playlist.settings.mode);
  params.set("rounds", String(playlist.settings.rounds));
  params.set("lives", String(playlist.settings.lives));
  return params;
}

/** Relative link by default; pass an origin to build an absolute share link. */
export function playlistPlayHref(
  playlist: Pick<Playlist, "name" | "tracks" | "settings">,
  origin = "",
): string {
  const base = origin ? origin.replace(/\/$/, "") : "";
  return `${base}/playlists/play?${playlistShareParams(playlist).toString()}`;
}
