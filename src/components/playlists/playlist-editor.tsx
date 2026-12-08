"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  AudioLines,
  Check,
  Disc3,
  ExternalLink,
  Flag,
  Flame,
  Layers,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import clsx from "clsx";

import { Modal } from "@/components/modal";
import {
  FEED_META,
  GAME_MODE_META,
  readGamePreferences,
} from "@/lib/game-config";
import {
  DEFAULT_PLAYLIST_SETTINGS,
  PLAYLIST_MAX_TRACKS,
  createPlaylist,
  playlistCategoryCounts,
  type Playlist,
  type PlaylistSettings,
  type PlaylistTrack,
} from "@/lib/playlists";

type CategoryFilter = "ALL" | PlaylistTrack["category"];

function pluralRounds(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} раунд`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} раунда`;
  }
  return `${count} раундов`;
}

function pluralLives(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} жизнь`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} жизни`;
  }
  return `${count} жизней`;
}

function CategoryIcon({
  category,
  size = 14,
}: {
  category: PlaylistTrack["category"];
  size?: number;
}) {
  return category === "SPOTIFY" ? (
    <AudioLines size={size} strokeWidth={1.9} />
  ) : (
    <Disc3 size={size} strokeWidth={1.9} />
  );
}

function TrackCover({
  track,
  className,
}: {
  track: PlaylistTrack;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "relative block shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03]",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={track.coverUrl}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover"
      />
    </span>
  );
}

function previewEmbedSrc(track: PlaylistTrack): string | null {
  if (!track.platformId) return null;
  if (track.category === "SPOTIFY") {
    return `https://open.spotify.com/embed/track/${encodeURIComponent(track.platformId)}?utm_source=generator&theme=0`;
  }
  return `https://music.yandex.ru/iframe/track/${encodeURIComponent(track.platformId)}/`;
}

function previewExternalUrl(track: PlaylistTrack): string | null {
  if (!track.platformId) return null;
  if (track.category === "SPOTIFY") {
    return `https://open.spotify.com/track/${encodeURIComponent(track.platformId)}`;
  }
  return `https://music.yandex.ru/track/${encodeURIComponent(track.platformId)}`;
}

export function PlaylistEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: Playlist | null;
  onSave: (playlist: Playlist) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [tracks, setTracks] = useState<PlaylistTrack[]>(initial?.tracks ?? []);
  const [settings, setSettings] = useState<PlaylistSettings>(
    initial?.settings ?? DEFAULT_PLAYLIST_SETTINGS,
  );

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CategoryFilter>("ALL");
  const [results, setResults] = useState<PlaylistTrack[]>([]);
  const [searching, setSearching] = useState(true);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);

  useEffect(() => {
    const stored = readGamePreferences();
    if (!stored) return;
    setSettings({
      mode: stored.config.mode,
      rounds: stored.config.rounds,
      lives: stored.config.lives,
    });
  }, []);

  useEffect(() => {
    const trimmed = query.trim();

    let active = true;
    const controller = new AbortController();
    setSearching(true);
    setSearchError(null);

    const timer = window.setTimeout(() => {
      const params = new URLSearchParams({ q: trimmed, limit: "24" });
      if (filter !== "ALL") params.set("category", filter);

      fetch(`/api/catalog/search?${params.toString()}`, {
        signal: controller.signal,
      })
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.error ?? "Не удалось найти треки");
          }
          return data as { tracks: PlaylistTrack[] };
        })
        .then((data) => {
          if (!active) return;
          setResults(data.tracks);
        })
        .catch((error: unknown) => {
          if (!active) return;
          if (error instanceof DOMException && error.name === "AbortError") return;
          setSearchError(
            error instanceof Error ? error.message : "Не удалось найти треки",
          );
          setResults([]);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, trimmed.length === 0 ? 0 : 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, filter]);

  const addedIds = new Set(tracks.map((track) => track.id));
  const atLimit = tracks.length >= PLAYLIST_MAX_TRACKS;
  const counts = playlistCategoryCounts(tracks);
  const canSave = name.trim().length > 0 && tracks.length >= 2;

  const addTrack = (track: PlaylistTrack) => {
    setTracks((current) => {
      if (current.length >= PLAYLIST_MAX_TRACKS) return current;
      if (current.some((item) => item.id === track.id)) return current;
      return [...current, track];
    });
  };

  const removeTrack = (id: string) => {
    setTracks((current) => current.filter((track) => track.id !== id));
  };

  const moveTrack = (index: number, direction: -1 | 1) => {
    setTracks((current) => {
      const target = index + direction;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const save = () => {
    if (!canSave) return;
    const trimmedName = name.trim();
    const playlist = initial
      ? {
          ...initial,
          name: trimmedName,
          description: description.trim(),
          tracks,
          settings,
          updatedAt: Date.now(),
        }
      : createPlaylist({
          name: trimmedName,
          description: description.trim(),
          tracks,
          settings,
        });
    onSave(playlist);
  };

  const renderSearchPanel = (variant: "inline" | "modal") => (
    <>
      <div className="relative mt-4">
        <Search
          size={variant === "modal" ? 18 : 16}
          className="pointer-events-none absolute left-4 top-1/2 z-[1] -translate-y-1/2 text-white/25"
        />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Найти трек или артиста…"
          className={clsx("field", variant === "modal" && "h-12 text-[14px]")}
          style={{ paddingLeft: "2.75rem", paddingRight: "2.75rem" }}
          autoComplete="off"
          autoFocus={variant === "modal"}
        />
        {searching ? (
          <Loader2
            size={16}
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 animate-spin text-white/35"
          />
        ) : null}
      </div>

      <div className="mt-3 flex gap-2">
        {([
          { id: "ALL", label: "Все" },
          { id: "SPOTIFY", label: "Spotify" },
          { id: "YANDEX", label: "Яндекс" },
        ] as const).map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setFilter(option.id)}
            className={clsx(
              "h-9 rounded-full border px-3 text-[11px] font-semibold transition active:scale-95",
              filter === option.id
                ? "border-white/20 bg-white/[0.09] text-white"
                : "border-white/[0.07] bg-white/[0.02] text-white/40 hover:text-white/75",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
            {query.trim() ? "Результаты поиска" : "Популярное"}
          </p>
          <span className="text-[10px] text-white/25">
            Нажмите на обложку для прослушивания
          </span>
        </div>
        {searchError ? (
          <p className="rounded-2xl border border-red-500/25 bg-red-500/10 p-3 text-[12px] text-red-200">
            {searchError}
          </p>
        ) : searching && results.length === 0 ? (
          <div className="space-y-2">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-[62px] animate-pulse rounded-2xl border border-white/[0.06] bg-white/[0.025]"
              />
            ))}
          </div>
        ) : results.length === 0 ? (
          <p className="rounded-2xl border border-white/[0.06] bg-white/[0.015] px-5 py-6 text-center text-[12px] text-white/30">
            Ничего не нашлось. Попробуйте другое написание.
          </p>
        ) : (
          <ul
            className={clsx(
              "space-y-1.5 overflow-y-auto pr-1",
              variant === "modal"
                ? "h-[min(52vh,520px)]"
                : "max-h-[460px]",
            )}
          >
            {results.map((track) => {
              const isAdded = addedIds.has(track.id);
              const isPreviewing = previewId === track.id;
              const embedSrc = isPreviewing ? previewEmbedSrc(track) : null;
              const externalUrl = previewExternalUrl(track);
              return (
                <li
                  key={track.id}
                  className="rounded-2xl border border-white/[0.06] bg-white/[0.02] transition hover:border-white/[0.12] hover:bg-white/[0.04]"
                >
                  <div className="flex items-center gap-3 p-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewId((current) =>
                          current === track.id ? null : track.id,
                        )
                      }
                      className="group relative shrink-0"
                      aria-label={isPreviewing ? "Остановить превью" : "Прослушать трек"}
                      title={isPreviewing ? "Скрыть плеер" : "Прослушать"}
                    >
                      <TrackCover
                        track={track}
                        className={variant === "modal" ? "h-14 w-14" : "h-11 w-11"}
                      />
                      <span
                        className={clsx(
                          "absolute inset-0 grid place-items-center rounded-xl transition",
                          isPreviewing
                            ? "bg-black/55 text-white"
                            : "bg-black/0 text-transparent group-hover:bg-black/45 group-hover:text-white",
                        )}
                      >
                        {isPreviewing ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
                      </span>
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-white">
                        {track.title}
                      </p>
                      <p className="truncate text-[11px] text-white/40">
                        {track.artist}
                      </p>
                    </div>
                    <span
                      className="hidden shrink-0 rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] sm:inline-flex"
                      style={{
                        background: `${FEED_META[track.category].accent}18`,
                        color: FEED_META[track.category].accent,
                      }}
                    >
                      {track.category === "SPOTIFY" ? "Spotify" : "Яндекс"}
                    </span>
                    {externalUrl ? (
                      <a
                        href={externalUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        aria-label="Открыть трек"
                        title="Открыть на платформе"
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.02] text-white/35 transition hover:border-white/[0.2] hover:text-white active:scale-95"
                      >
                        <ExternalLink size={13} />
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => addTrack(track)}
                      disabled={isAdded || atLimit}
                      aria-label={isAdded ? "Уже добавлен" : "Добавить трек"}
                      className={clsx(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-full border transition active:scale-95",
                        isAdded
                          ? "border-spotify/30 bg-spotify/15 text-spotify"
                          : "border-white/[0.1] bg-white/[0.04] text-white/60 hover:border-white/[0.24] hover:text-white disabled:opacity-30",
                      )}
                    >
                      {isAdded ? <Check size={14} /> : <Plus size={14} />}
                    </button>
                  </div>
                  {isPreviewing ? (
                    <div className="border-t border-white/[0.06] px-2.5 pb-2.5 pt-2">
                      {embedSrc ? (
                        <iframe
                          src={embedSrc}
                          title={`Превью: ${track.title}`}
                          className="w-full rounded-xl border-0"
                          style={{ height: track.category === "SPOTIFY" ? 80 : 100 }}
                          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                          loading="lazy"
                        />
                      ) : (
                        <p className="px-2 py-2 text-[11px] text-white/40">
                          У этого трека нет ID для встроенного плеера.
                          {externalUrl ? (
                            <>
                              {" "}
                              <a
                                href={externalUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="underline decoration-white/20 underline-offset-2 hover:text-white"
                              >
                                Открыть на платформе
                              </a>
                              .
                            </>
                          ) : null}
                        </p>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );

  return (
    <div className="shell pb-28 pt-6 sm:pt-9 xl:pb-14">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-white/45 transition hover:text-white"
      >
        <ArrowLeft size={13} />
        К плейлистам
      </button>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Конструктор</p>
          <h1 className="mt-2 font-display text-[clamp(32px,5vw,58px)] font-black italic leading-[0.95] tracking-[-0.045em] text-white">
            {initial ? "Изменить плейлист" : "Новый плейлист"}
          </h1>
          <p className="mt-2 max-w-[720px] text-[13.5px] leading-relaxed text-white/48">
            Найдите треки каталога и соберите свой набор. Для плейлистов доступны
            треки Spotify от 10 млн стримов и треки Яндекс Музыки с реальной
            статистикой в чарте. Ссылкой можно поделиться — друг откроет эти же
            треки.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-[0.13em] text-white/40">
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5">
            {tracks.length} / {PLAYLIST_MAX_TRACKS} треков
          </span>
          {counts.SPOTIFY > 0 ? (
            <span className="rounded-full border border-spotify/25 bg-spotify/10 px-3 py-1.5 text-spotify">
              Spotify {counts.SPOTIFY}
            </span>
          ) : null}
          {counts.YANDEX > 0 ? (
            <span className="rounded-full border border-yandex/25 bg-yandex/10 px-3 py-1.5 text-yandex">
              Яндекс {counts.YANDEX}
            </span>
          ) : null}
        </div>
      </div>

      <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <div className="space-y-4">
          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <p className="text-[15px] font-bold text-white">Название и описание</p>
            <div className="mt-4 grid gap-3">
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
                  Название
                </span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  placeholder="Например: Дуэль с друзьями"
                  className="field"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
                  Описание · необязательно
                </span>
                <textarea
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={280}
                  rows={2}
                  placeholder="Правила встречи или просто заметка"
                  className="field resize-none"
                />
              </label>
            </div>
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[15px] font-bold text-white">Найти треки</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Сразу показываем популярное. Начните вводить название или
                  артиста, чтобы сузить список.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="hidden rounded-full border border-white/[0.07] bg-white/[0.025] px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white/30 sm:inline-flex">
                  Spotify 10M+ · Яндекс 100K+
                </span>
                <button
                  type="button"
                  onClick={() => setSearchExpanded(true)}
                  className="btn btn-ghost h-10 rounded-full px-3 text-[11px] font-semibold active:scale-95"
                >
                  <Maximize2 size={14} />
                  Развернуть
                </button>
              </div>
            </div>

            {renderSearchPanel("inline")}
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-bold text-white">Треки в плейлисте</p>
                <p className="mt-1 text-[11px] text-white/38">
                  Порядок не влияет на игру, но помогает навести порядок.
                </p>
              </div>
              <span className="font-mono text-[11px] text-white/30">
                {tracks.length}
              </span>
            </div>

            {tracks.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.012] px-5 py-8 text-center">
                <Layers size={24} className="mx-auto text-white/20" />
                <p className="mt-2 text-[12px] text-white/35">
                  Пока пусто. Добавьте минимум два трека.
                </p>
              </div>
            ) : (
              <ul className="mt-4 max-h-[460px] space-y-1.5 overflow-y-auto pr-1">
                {tracks.map((track, index) => {
                  const isPreviewing = previewId === track.id;
                  const embedSrc = isPreviewing ? previewEmbedSrc(track) : null;
                  const externalUrl = previewExternalUrl(track);
                  return (
                    <li
                      key={track.id}
                      className="rounded-2xl border border-white/[0.06] bg-white/[0.02]"
                    >
                      <div className="flex items-center gap-2.5 p-2.5">
                        <span className="w-5 shrink-0 text-center font-mono text-[10px] text-white/25">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewId((current) =>
                              current === track.id ? null : track.id,
                            )
                          }
                          className="group relative shrink-0"
                          aria-label={isPreviewing ? "Остановить превью" : "Прослушать трек"}
                          title={isPreviewing ? "Скрыть плеер" : "Прослушать"}
                        >
                          <TrackCover track={track} className="h-11 w-11" />
                          <span
                            className={clsx(
                              "absolute inset-0 grid place-items-center rounded-xl transition",
                              isPreviewing
                                ? "bg-black/55 text-white"
                                : "bg-black/0 text-transparent group-hover:bg-black/45 group-hover:text-white",
                            )}
                          >
                            {isPreviewing ? <Pause size={14} /> : <Play size={14} className="ml-0.5" />}
                          </span>
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold text-white">
                            {track.title}
                          </p>
                          <p className="truncate text-[11px] text-white/40">
                            {track.artist}
                          </p>
                        </div>
                        <span
                          className="hidden shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] sm:inline-flex"
                          style={{
                            background: `${FEED_META[track.category].accent}18`,
                            color: FEED_META[track.category].accent,
                          }}
                        >
                          <CategoryIcon category={track.category} size={10} />
                          {track.category === "SPOTIFY" ? "Spotify" : "Яндекс"}
                        </span>
                        <div className="flex shrink-0 items-center gap-0.5">
                          {externalUrl ? (
                            <a
                              href={externalUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              aria-label="Открыть трек"
                              title="Открыть на платформе"
                              className="grid h-8 w-8 place-items-center rounded-lg text-white/30 transition hover:bg-white/[0.06] hover:text-white"
                            >
                              <ExternalLink size={12} />
                            </a>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => moveTrack(index, -1)}
                            disabled={index === 0}
                            aria-label="Выше"
                            className="grid h-8 w-8 place-items-center rounded-lg text-white/35 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-20"
                          >
                            <ArrowUp size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveTrack(index, 1)}
                            disabled={index === tracks.length - 1}
                            aria-label="Ниже"
                            className="grid h-8 w-8 place-items-center rounded-lg text-white/35 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-20"
                          >
                            <ArrowDown size={12} />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeTrack(track.id)}
                            aria-label="Убрать трек"
                            className="grid h-8 w-8 place-items-center rounded-lg text-white/30 transition hover:bg-red-500/15 hover:text-red-300"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                      {isPreviewing ? (
                        <div className="border-t border-white/[0.06] px-2.5 pb-2.5 pt-2">
                          {embedSrc ? (
                            <iframe
                              src={embedSrc}
                              title={`Превью: ${track.title}`}
                              className="w-full rounded-xl border-0"
                              style={{ height: track.category === "SPOTIFY" ? 80 : 100 }}
                              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                              loading="lazy"
                            />
                          ) : (
                            <p className="px-2 py-2 text-[11px] text-white/40">
                              Нет ID для встроенного плеера.
                            </p>
                          )}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24">
          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/85 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[15px] font-bold text-white">Формат игры</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Общий для режимов и плейлистов. Меняется в «Режимах» — здесь
                  показываем текущий.
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#b06bff]/25 bg-[#b06bff]/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[#c89bff]">
                <Layers size={10} />
                Общий
              </span>
            </div>

            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.018] p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/55">
                {settings.mode === "SURVIVAL" ? (
                  <Flame size={16} />
                ) : (
                  <Flag size={16} />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-bold text-white">
                  {GAME_MODE_META[settings.mode].label}
                </p>
                <p className="mt-0.5 text-[10px] text-white/35">
                  {settings.mode === "MARATHON"
                    ? `${pluralRounds(settings.rounds)} · ${pluralLives(settings.lives)}`
                    : GAME_MODE_META.SURVIVAL.shortLabel}
                </p>
              </div>
            </div>

            <Link
              href="/modes"
              className="btn mt-3 h-10 w-full rounded-full border border-white/[0.08] bg-white/[0.03] text-[11.5px] font-semibold text-white/55 transition hover:border-white/[0.16] hover:text-white"
            >
              Изменить в режимах
              <ArrowRight size={13} />
            </Link>
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#101015]/90 p-5 shadow-[0_24px_70px_-40px_rgba(0,0,0,0.95)] backdrop-blur-md sm:p-6">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/45">
                <Save size={16} />
              </span>
              <div>
                <p className="text-[13px] font-bold text-white">Готово к игре?</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  {tracks.length < 2
                    ? "Добавьте хотя бы два трека."
                    : "Можно сохранять и делиться ссылкой."}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={save}
              disabled={!canSave}
              className="btn mt-4 h-[48px] w-full rounded-full bg-[#b06bff] text-[13px] font-black text-[#12061c] shadow-[0_12px_34px_-8px_rgba(176,107,255,0.55)] transition hover:scale-[1.01] disabled:opacity-35"
            >
              <Save size={15} />
              Сохранить плейлист
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="btn mt-2 h-10 w-full rounded-full bg-white/[0.04] text-[11.5px] font-semibold text-white/55 transition hover:bg-white/[0.08] hover:text-white"
            >
              Отмена
            </button>
            <p className="mt-3 text-center text-[9.5px] leading-relaxed text-white/22">
              Плейлист хранится в этом браузере. Ссылка для друзей содержит
              список треков.
            </p>
          </section>
        </aside>
      </div>

      {/* Sticky mobile save CTA */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#070709]/95 px-4 pt-3 backdrop-blur-md xl:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-semibold text-white">
              {tracks.length} / {PLAYLIST_MAX_TRACKS} треков
            </p>
            <p className="truncate text-[10px] text-white/35">
              {tracks.length < 2
                ? "Добавьте минимум два трека"
                : "Можно сохранять"}
            </p>
          </div>
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className="btn h-11 shrink-0 rounded-full bg-[#b06bff] px-5 text-[13px] font-black text-[#12061c] shadow-[0_12px_34px_-8px_rgba(176,107,255,0.55)] active:scale-95 disabled:opacity-35"
          >
            <Save size={15} />
            Сохранить
          </button>
        </div>
      </div>

      <Modal
        open={searchExpanded}
        onClose={() => setSearchExpanded(false)}
        eyebrow="Каталог"
        title="Найти треки для плейлиста"
        maxWidth="max-w-5xl"
      >
        <p className="text-[11.5px] leading-relaxed text-white/45">
          Здесь больше места для поиска. Треки добавляются прямо в плейлист —
          окно можно не закрывать. Доступны Spotify от 10 млн стримов и треки
          Яндекс Музыки с реальной статистикой в чарте.
        </p>
        {renderSearchPanel("modal")}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
          <span className="text-[11px] text-white/35">
            В плейлисте: {tracks.length} / {PLAYLIST_MAX_TRACKS}
          </span>
          <button
            type="button"
            onClick={() => setSearchExpanded(false)}
            className="btn h-10 rounded-full px-5 text-[12px] font-bold"
            style={{
              background: "var(--button-gradient, var(--theme-accent))",
              color: "var(--button-text)",
              boxShadow: "0 12px 34px -8px var(--button-glow)",
            }}
          >
            Готово
          </button>
        </div>
      </Modal>
    </div>
  );
}
