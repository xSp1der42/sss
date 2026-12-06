"use client";

import {
  ArrowRight,
  AudioLines,
  Check,
  Disc3,
  Edit3,
  Globe,
  Heart,
  Layers,
  ListMusic,
  Play,
  Plus,
  Share2,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import clsx from "clsx";

import { PlaylistEditor } from "@/components/playlists/playlist-editor";
import { communityPlaylistPlayHref } from "@/lib/community-playlists";
import { GAME_MODE_META, readGamePreferences } from "@/lib/game-config";
import { formatNumber } from "@/lib/format";
import {
  DEFAULT_PLAYLIST_SETTINGS,
  deletePlaylist,
  playlistCategoryCounts,
  playlistIsPlayable,
  playlistPlayHref,
  readPlaylists,
  upsertPlaylist,
  type Playlist,
  type PlaylistSettings,
} from "@/lib/playlists";

function PlaylistCard({
  playlist,
  format,
  copied,
  onPlay,
  onEdit,
  onShare,
  onDelete,
  onPublish,
}: {
  playlist: Playlist;
  format: PlaylistSettings;
  copied: boolean;
  onPlay: () => void;
  onEdit: () => void;
  onShare: () => void;
  onDelete: () => void;
  onPublish: () => void;
}) {
  const counts = playlistCategoryCounts(playlist.tracks);
  const playable = playlistIsPlayable(playlist.tracks);
  const isMarathon = format.mode === "MARATHON";
  const cover = playlist.tracks[0]?.coverUrl ?? null;
  const modeLabel = isMarathon
    ? `Марафон ${format.rounds}×${format.lives}`
    : GAME_MODE_META.SURVIVAL.label;

  return (
    <article className="group flex flex-col overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/85 shadow-[0_20px_60px_-45px_rgba(0,0,0,0.95)] backdrop-blur-md transition hover:border-white/[0.14]">
      <div className="relative h-[142px] overflow-hidden">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-70 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-85"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-white/[0.03] text-white/15">
            <ListMusic size={34} strokeWidth={1.4} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0c0e12] via-[#0c0e12]/45 to-transparent" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-black/45 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-white/70 backdrop-blur-md">
            <Sparkles size={10} />
            Свой плейлист
          </span>
          {playable ? (
            <span className="rounded-full border border-spotify/30 bg-spotify/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-spotify">
              Готов
            </span>
          ) : (
            <span className="rounded-full border border-yandex/30 bg-yandex/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-yandex">
              Мало треков
            </span>
          )}
        </div>
        <div className="absolute inset-x-0 bottom-0 p-4">
          <h2 className="line-clamp-1 text-[20px] font-bold tracking-[-0.025em] text-white">
            {playlist.name}
          </h2>
          <p className="mt-1 text-[11px] text-white/45">
            {playlist.tracks.length} треков · {modeLabel}
          </p>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        {playlist.description ? (
          <p className="line-clamp-2 text-[11.5px] leading-relaxed text-white/40">
            {playlist.description}
          </p>
        ) : (
          <p className="text-[11.5px] leading-relaxed text-white/28">
            Без описания
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {counts.SPOTIFY > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-spotify/25 bg-spotify/10 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] text-spotify">
              <AudioLines size={10} />
              Spotify {counts.SPOTIFY}
            </span>
          ) : null}
          {counts.YANDEX > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-yandex/25 bg-yandex/10 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] text-yandex">
              <Disc3 size={10} />
              Яндекс {counts.YANDEX}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.07] bg-white/[0.03] px-2 py-1 font-mono text-[9px] text-white/35">
            {formatNumber(playlist.tracks.length)} / 100
          </span>
        </div>

        {!playable ? (
          <p className="mt-3 rounded-xl border border-yandex/20 bg-yandex/[0.07] p-2.5 text-[10px] leading-relaxed text-yandex/80">
            Для игры нужно минимум два трека. Добавьте ещё один трек.
          </p>
        ) : null}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          {playable ? (
            <button
              type="button"
              onClick={onPlay}
              className="btn h-11 min-w-[8rem] flex-1 rounded-full bg-[#b06bff] text-[12px] font-black text-[#12061c] shadow-[0_10px_28px_-10px_rgba(176,107,255,0.65)] transition hover:scale-[1.015] active:scale-95"
            >
              <Play size={14} fill="currentColor" />
              Играть
            </button>
          ) : (
            <button
              type="button"
              onClick={onEdit}
              className="btn h-11 min-w-[8rem] flex-1 rounded-full bg-white/[0.06] text-[12px] font-semibold text-white/55 transition hover:bg-white/[0.1] active:scale-95"
            >
              <Edit3 size={13} />
              Дособрать
            </button>
          )}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onShare}
              aria-label="Скопировать ссылку"
              title="Скопировать ссылку"
              className={clsx(
                "grid h-10 w-10 shrink-0 place-items-center rounded-full border transition active:scale-95",
                copied
                  ? "border-spotify/35 bg-spotify/15 text-spotify"
                  : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:border-white/[0.18] hover:text-white",
              )}
            >
              {copied ? <Check size={14} /> : <Share2 size={14} />}
            </button>
            <button
              type="button"
              onClick={onEdit}
              aria-label="Изменить плейлист"
              title="Изменить"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-white/50 transition hover:border-white/[0.18] hover:text-white active:scale-95"
            >
              <Edit3 size={14} />
            </button>
            <button
              type="button"
              onClick={onPublish}
              aria-label="Опубликовать плейлист"
              title="Опубликовать в сообществе"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-white/50 transition hover:border-[#b06bff]/40 hover:text-[#c89bff] active:scale-95"
            >
              <Globe size={14} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              aria-label="Удалить плейлист"
              title="Удалить"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/[0.06] bg-white/[0.02] text-white/30 transition hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-300 active:scale-95"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PlaylistLobby() {
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [format, setFormat] = useState<PlaylistSettings>(
    DEFAULT_PLAYLIST_SETTINGS,
  );
  const [ready, setReady] = useState(false);
  const [editor, setEditor] = useState<{ playlist: Playlist | null } | null>(
    null,
  );
  const [copied, setCopied] = useState<string | null>(null);
  const [publicPlaylists, setPublicPlaylists] = useState<any[]>([]);

  useEffect(() => {
    fetch("/api/community-playlists?limit=30")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.playlists)) setPublicPlaylists(data.playlists);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const stored = readGamePreferences();
    if (stored) {
      setFormat({
        mode: stored.config.mode,
        rounds: stored.config.rounds,
        lives: stored.config.lives,
      });
    }
    setPlaylists(readPlaylists());
    setReady(true);
  }, []);

  const openNew = () => setEditor({ playlist: null });
  const openEdit = (playlist: Playlist) => setEditor({ playlist });

  const handleSave = (playlist: Playlist) => {
    setPlaylists(upsertPlaylist(playlist));
    setEditor(null);
  };

  const handleDelete = (playlist: Playlist) => {
    if (!window.confirm(`Удалить плейлист «${playlist.name}»?`)) return;
    setPlaylists(deletePlaylist(playlist.id));
  };

  const handleShare = async (playlist: Playlist) => {
    const url = playlistPlayHref(
      { ...playlist, settings: format },
      window.location.origin,
    );
    try {
      await navigator.clipboard.writeText(url);
      setCopied(playlist.id);
      window.setTimeout(() => {
        setCopied((current) => (current === playlist.id ? null : current));
      }, 1800);
    } catch {
      window.prompt("Скопируйте ссылку на плейлист", url);
    }
  };

  const handleSavePublic = async (playlist: any) => {
    try {
      const method = playlist.savedByMe ? "DELETE" : "POST";
      const res = await fetch(`/api/community-playlists/${playlist.id}/save`, { method });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка");
      setPublicPlaylists((prev) =>
        prev.map((item) =>
          item.id === playlist.id
            ? {
                ...item,
                savedByMe: !item.savedByMe,
                saves: data.saves,
                likes: typeof data.likes === "number" ? data.likes : item.likes,
                plays: typeof data.plays === "number" ? data.plays : item.plays,
                reputation:
                  typeof data.reputation === "number"
                    ? data.reputation
                    : item.reputation,
              }
            : item,
        ),
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    }
  };

  const handleLikePublic = async (playlist: any) => {
    try {
      const method = playlist.likedByMe ? "DELETE" : "POST";
      const res = await fetch(`/api/community-playlists/${playlist.id}/like`, { method });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Ошибка");
      setPublicPlaylists((prev) =>
        prev.map((item) =>
          item.id === playlist.id
            ? {
                ...item,
                likedByMe: !item.likedByMe,
                likes: typeof data.likes === "number" ? data.likes : item.likes,
                plays: typeof data.plays === "number" ? data.plays : item.plays,
                reputation:
                  typeof data.reputation === "number"
                    ? data.reputation
                    : item.reputation,
              }
            : item,
        ),
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    }
  };

  const handlePublish = async (playlist: Playlist) => {
    const isPublic = window.confirm(
      "Опубликовать плейлист в сообществе? Нажмите OK для публичного, Отмена для приватного.",
    );
    // confirm returns true for OK (public), false for cancel (private)
    const visibility = isPublic;
    try {
      const res = await fetch("/api/community-playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: playlist.name,
          description: playlist.description,
          sourceId: playlist.id,
          trackIds: playlist.tracks.map((track) => track.id),
          mode: playlist.settings.mode,
          rounds: playlist.settings.rounds,
          lives: playlist.settings.lives,
          isPublic: visibility,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось опубликовать");
      alert(
        visibility
          ? "Плейлист опубликован публично. Управляйте им в профиле."
          : "Плейлист сохранён как приватный. Управляйте им в профиле.",
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : "Ошибка");
    }
  };

  const openPlaylist = (playlist: Playlist) => {
    window.location.href = playlistPlayHref({ ...playlist, settings: format });
  };

  if (editor) {
    return (
      <PlaylistEditor
        key={editor.playlist?.id ?? "new"}
        initial={editor.playlist}
        onSave={handleSave}
        onCancel={() => setEditor(null)}
      />
    );
  }

  return (
    <div className="shell pb-16 pt-6 sm:pb-14 sm:pt-10">
      <section className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <ListMusic size={11} />
            Свои наборы треков
          </p>
          <h1 className="mt-2 font-display text-[clamp(36px,6vw,74px)] font-black italic leading-[0.9] tracking-[-0.045em]">
            <span className="text-white">Собери</span>{" "}
            <span className="text-[#c89bff]">плейлист</span>
          </h1>
          <p className="mt-3 max-w-[720px] text-[14px] leading-relaxed text-white/50 sm:text-[15px]">
            Любые треки каталога от 1 млн прослушиваний — в свой набор. Играйте
            сам, передавайте ссылку другу или используйте плейлист как колоду
            для встречи.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/modes"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10.5px] font-semibold text-white/45 transition hover:border-white/[0.16] hover:text-white"
            >
              <Layers size={11} />
              Обычные режимы
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.015] px-3 py-1.5 text-[10.5px] text-white/30">
              Плейлисты не попадают в общий лидерборд
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="btn h-12 w-full shrink-0 rounded-full bg-[#b06bff] px-7 text-[13px] font-black text-[#12061c] shadow-[0_14px_38px_-8px_rgba(176,107,255,0.55)] transition hover:scale-[1.02] active:scale-95 sm:h-[52px] sm:w-auto"
        >
          <Plus size={16} />
          Новый плейлист
        </button>
      </section>

      <div className="mt-8">
        {!ready ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-[330px] animate-pulse rounded-[26px] border border-white/[0.06] bg-white/[0.02]"
              />
            ))}
          </div>
        ) : playlists.length === 0 ? (
          <div className="rounded-[28px] border border-dashed border-white/[0.1] bg-white/[0.015] px-6 py-14 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/30">
              <ListMusic size={26} strokeWidth={1.5} />
            </span>
            <h2 className="mt-4 text-[19px] font-bold text-white">
              Пока нет ни одного плейлиста
            </h2>
            <p className="mx-auto mt-2 max-w-[520px] text-[12.5px] leading-relaxed text-white/38">
              Соберите набор из любимых треков и отправьте ссылку другу. Формат
              игры общий — он берётся из раздела «Режимы». Всё хранится в этом
              браузере.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="btn mt-5 h-11 rounded-full bg-[#b06bff] px-6 text-[12px] font-black text-[#12061c]"
            >
              <Plus size={15} />
              Создать первый
            </button>
          </div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/35">
                Мои плейлисты · {playlists.length}
              </p>
              <button
                type="button"
                onClick={openNew}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/40 transition hover:text-white"
              >
                <Plus size={12} />
                Добавить ещё
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {playlists.map((playlist) => (
                <PlaylistCard
                  key={playlist.id}
                  playlist={playlist}
                  format={format}
                  copied={copied === playlist.id}
                  onPlay={() => openPlaylist(playlist)}
                  onEdit={() => openEdit(playlist)}
                  onShare={() => void handleShare(playlist)}
                  onDelete={() => handleDelete(playlist)}
                  onPublish={() => void handlePublish(playlist)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {publicPlaylists.length > 0 ? (
        <section className="mt-8">
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/35">
              Публичные плейлисты сообщества · {publicPlaylists.length}
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {publicPlaylists.map((playlist) => (
              <article
                key={playlist.id}
                className="flex flex-col overflow-hidden rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/85 p-4"
              >
                <h3 className="truncate text-[16px] font-bold text-white">
                  {playlist.name}
                </h3>
                <p className="mt-1 text-[11px] text-white/40">
                  {playlist.trackCount} треков · от {playlist.owner?.name}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-white/45">
                  <span className="inline-flex items-center gap-1 text-rose-300/70">
                    <Heart size={10} fill="currentColor" />
                    {formatNumber(playlist.likes ?? 0)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Play size={10} fill="currentColor" />
                    {formatNumber(playlist.plays ?? 0)} игр
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Check size={10} />
                    {formatNumber(playlist.saves ?? 0)} сохр.
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#c89bff]">
                    <Sparkles size={10} />
                    репутация {formatNumber(playlist.reputation ?? 0)}
                  </span>
                </div>
                {playlist.description ? (
                  <p className="mt-2 line-clamp-2 text-[11.5px] text-white/40">
                    {playlist.description}
                  </p>
                ) : null}
                <div className="mt-auto flex items-center gap-2 pt-4">
                  <Link
                    href={communityPlaylistPlayHref(playlist)}
                    className="btn h-11 flex-1 rounded-full bg-[#b06bff] text-[12px] font-black text-[#12061c] active:scale-95"
                  >
                    <Play size={13} fill="currentColor" />
                    Играть
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLikePublic(playlist)}
                    className={clsx(
                      "grid h-11 w-11 shrink-0 place-items-center rounded-full border transition active:scale-95",
                      playlist.likedByMe
                        ? "border-rose-400/35 bg-rose-400/15 text-rose-300"
                        : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-rose-300",
                    )}
                    title={playlist.likedByMe ? "Убрать лайк" : "Лайкнуть"}
                  >
                    <Heart
                      size={14}
                      fill={playlist.likedByMe ? "currentColor" : "none"}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSavePublic(playlist)}
                    className={clsx(
                      "grid h-11 w-11 shrink-0 place-items-center rounded-full border transition active:scale-95",
                      playlist.savedByMe
                        ? "border-spotify/35 bg-spotify/15 text-spotify"
                        : "border-white/[0.08] bg-white/[0.03] text-white/50 hover:text-white",
                    )}
                    title={playlist.savedByMe ? "Убрать из сохранённых" : "Сохранить"}
                  >
                    {playlist.savedByMe ? <Check size={14} /> : <Plus size={14} />}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-8 flex flex-col gap-4 rounded-[26px] border border-white/[0.08] bg-white/[0.02] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <p className="text-[13px] font-bold text-white">Как это работает</p>
          <p className="mt-1 max-w-[760px] text-[11.5px] leading-relaxed text-white/38">
            Найдите треки через поиск — популярное показываем сразу. В игре оба
            трека раунда всегда с одной платформы, поэтому Spotify-стримы и
            слушатели Яндекса не смешиваются. Формат игры общий с «Режимами»:
            выберите его там, и он применится к плейлистам.
          </p>
        </div>
        <Link
          href="/modes"
          className="btn h-10 shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 text-[11.5px] font-semibold text-white/55 hover:border-white/[0.16] hover:text-white"
        >
          К режимам
          <ArrowRight size={13} />
        </Link>
      </section>
    </div>
  );
}
