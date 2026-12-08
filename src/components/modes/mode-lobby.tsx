"use client";

import {
  AudioLines,
  ArrowRight,
  Check,
  Disc3,
  Flame,
  Flag,
  Heart,
  Layers,
  ListMusic,
  Lock,
  Mic2,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import clsx from "clsx";

import {
  DEFAULT_GAME_CONFIG,
  FEED_META,
  GAME_KIND_META,
  GAME_KINDS,
  GAME_MODE_META,
  GAME_MODES,
  MARATHON_LIFE_OPTIONS,
  MARATHON_ROUND_OPTIONS,
  SOLO_FEEDS,
  applyMotionPreference,
  gameConfigHref,
  readGamePreferences,
  writeGamePreferences,
  type GameConfig,
  type GameFeed,
  type GameMode,
} from "@/lib/game-config";
import {
  parsePlaylistIds,
  playlistCategoryCounts,
  playlistIsPlayable,
  playlistPlayHref,
  readPlaylists,
  type Playlist,
} from "@/lib/playlists";
import { isMuted, setMuted as setSoundMuted } from "@/lib/sound";

function pluralLives(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} жизнь`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} жизни`;
  }
  return `${count} жизней`;
}

function pluralRounds(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} раунд`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) {
    return `${count} раунда`;
  }
  return `${count} раундов`;
}

function FeedIcon({ feed, size = 18 }: { feed: GameFeed; size?: number }) {
  if (feed === "SPOTIFY") return <AudioLines size={size} strokeWidth={1.9} />;
  if (feed === "YANDEX") return <Disc3 size={size} strokeWidth={1.9} />;
  return <Layers size={size} strokeWidth={1.9} />;
}

function OptionCard({
  active,
  onClick,
  title,
  subtitle,
  icon,
  accent,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  accent?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "group relative flex min-w-0 items-start gap-3 rounded-[20px] border p-4 text-left transition-all duration-200",
        active
          ? "bg-white/[0.06] shadow-[0_16px_40px_-24px_rgba(0,0,0,0.9)]"
          : "border-white/[0.07] bg-white/[0.018] hover:border-white/[0.14] hover:bg-white/[0.035]",
      )}
      style={
        active
          ? {
              borderColor: accent ? `${accent}88` : "rgba(255,255,255,0.22)",
              boxShadow: accent ? `inset 0 0 0 1px ${accent}33` : undefined,
            }
          : undefined
      }
    >
      <span
        className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl border"
        style={{
          borderColor: active && accent ? `${accent}55` : "rgba(255,255,255,0.08)",
          background: active && accent ? `${accent}22` : "rgba(255,255,255,0.025)",
          color: active && accent ? accent : "rgba(255,255,255,0.5)",
        }}
      >
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-bold leading-tight text-white">
          {title}
        </span>
        <span className="mt-1 block text-[10.5px] leading-relaxed text-white/38">
          {subtitle}
        </span>
      </span>
      {active ? (
        <span
          className="absolute right-3 top-3 h-1.5 w-1.5 rounded-full"
          style={{ background: accent ?? "#fff" }}
        />
      ) : null}
    </button>
  );
}

function PlaylistSourceRow({
  active,
  onClick,
  title,
  subtitle,
  coverUrl,
  trailing,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle: string;
  coverUrl: string | null;
  trailing: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "flex w-full items-center gap-3 rounded-[18px] border p-3 text-left transition",
        active
          ? "border-[#b06bff]/55 bg-[#b06bff]/10"
          : "border-white/[0.07] bg-white/[0.018] hover:border-white/[0.14] hover:bg-white/[0.035]",
      )}
    >
      <span className="relative block h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03]">
        {coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="grid h-full w-full place-items-center text-white/25">
            <ListMusic size={18} strokeWidth={1.7} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12.5px] font-bold text-white">
          {title}
        </span>
        <span className="mt-0.5 block truncate text-[10.5px] text-white/38">
          {subtitle}
        </span>
      </span>
      {trailing}
      <span
        className={clsx(
          "grid h-5 w-5 shrink-0 place-items-center rounded-full border transition",
          active
            ? "border-[#b06bff] bg-[#b06bff] text-[#12061c]"
            : "border-white/15 text-transparent",
        )}
      >
        <Check size={12} strokeWidth={3} />
      </span>
    </button>
  );
}

export function ModeLobby({ canUsePlaylists }: { canUsePlaylists: boolean }) {
  const router = useRouter();
  const [config, setConfig] = useState<GameConfig>(DEFAULT_GAME_CONFIG);
  const [animations, setAnimations] = useState(true);
  const [muted, setMutedState] = useState(true);
  const [ready, setReady] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null,
  );
  const [playlistLink, setPlaylistLink] = useState("");
  const [playlistLinkError, setPlaylistLinkError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    const stored = readGamePreferences();
    if (stored) {
      setConfig(stored.config);
      setAnimations(stored.animations);
    }
    setMutedState(isMuted());
    setPlaylists(canUsePlaylists ? readPlaylists() : []);
    setReady(true);
  }, [canUsePlaylists]);

  useEffect(() => {
    if (!ready) return;
    writeGamePreferences({ config, animations });
    applyMotionPreference(animations);
  }, [config, animations, ready]);

  const update = (patch: Partial<GameConfig>) => {
    setConfig((current) => ({ ...current, ...patch }));
  };

  const selectedPlaylist =
    playlists.find((playlist) => playlist.id === selectedPlaylistId) ?? null;
  const selectedPlaylistPlayable = selectedPlaylist
    ? playlistIsPlayable(selectedPlaylist.tracks)
    : false;
  const selectedPlaylistCounts = selectedPlaylist
    ? playlistCategoryCounts(selectedPlaylist.tracks)
    : null;
  const activeFeed: GameFeed = selectedPlaylist ? "MIX" : config.feed;
  const feedMeta = FEED_META[activeFeed];
  const kindMeta = GAME_KIND_META[config.kind];
  const modeMeta = GAME_MODE_META[config.mode];
  const isMarathon = config.mode === "MARATHON";
  const canStart = !selectedPlaylist || selectedPlaylistPlayable;
  const playHref =
    selectedPlaylist && selectedPlaylistPlayable
      ? playlistPlayHref({
          ...selectedPlaylist,
          settings: {
            mode: config.mode,
            rounds: config.rounds,
            lives: config.lives,
          },
        })
      : gameConfigHref(config);

  const startPlaylistFromLink = (event: React.FormEvent) => {
    event.preventDefault();
    setPlaylistLinkError(null);

    const raw = playlistLink.trim();
    if (!raw) return;

    let ids: string[] = [];
    let name: string | undefined;

    try {
      const url = new URL(raw, window.location.origin);
      ids = parsePlaylistIds(
        url.searchParams.get("ids") ?? url.searchParams.get("playlist") ?? "",
      );
      name = url.searchParams.get("name") ?? undefined;
    } catch {
      /* plain list of ids below */
    }

    if (ids.length < 2) {
      const plain = parsePlaylistIds(raw);
      if (
        plain.length >= 2 &&
        plain.every((id) => /^[A-Za-z0-9_-]{6,}$/.test(id))
      ) {
        ids = plain;
        name = undefined;
      }
    }

    if (ids.length < 2) {
      setPlaylistLinkError(
        "Нужна ссылка на плейлист или минимум два ID треков через запятую.",
      );
      return;
    }

    const params = new URLSearchParams();
    params.set("ids", ids.join(","));
    if (name) params.set("name", name);
    params.set("mode", config.mode);
    params.set("rounds", String(config.rounds));
    params.set("lives", String(config.lives));
    router.push(`/playlists/play?${params.toString()}`);
  };

  const reset = () => {
    setConfig(DEFAULT_GAME_CONFIG);
    setAnimations(true);
    setSoundMuted(false);
    setMutedState(false);
    setSelectedPlaylistId(null);
    setPlaylistLink("");
    setPlaylistLinkError(null);
    applyMotionPreference(true);
  };

  return (
    <div className="shell pb-28 pt-6 sm:pt-10 xl:pb-14">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Sparkles size={11} />
            Режимы и настройки
          </p>
          <h1 className="mt-2 font-display text-[clamp(38px,6vw,76px)] font-black italic leading-[0.9] tracking-[-0.045em]">
            <span className="text-white">Собери</span>{" "}
            <span style={{ color: feedMeta.accent }}>свою игру</span>
          </h1>
          <p className="mt-3 max-w-[680px] text-[14px] leading-relaxed text-white/50 sm:text-[15px]">
            Выберите свой плейлист или случайный каталог, платформу, объект
            сравнения и формат. Настройки сохраняются на этом устройстве.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
            {feedMeta.label}
          </span>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
            {selectedPlaylist ? GAME_KIND_META.TRACKS.label : kindMeta.label}
          </span>
          {selectedPlaylist ? (
            <span className="max-w-[220px] truncate rounded-full border border-[#b06bff]/30 bg-[#b06bff]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#d9bbff]">
              {selectedPlaylist.name}
            </span>
          ) : null}
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
            {modeMeta.label}
          </span>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(300px,0.75fr)]">
        <div className="space-y-4">
          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Плейлист</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Играйте по случайному каталогу или по своему набору треков.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">01</span>
            </div>

            {canUsePlaylists ? (
              <>
                <div className="mt-4 max-h-[300px] space-y-2 overflow-y-auto pr-1">
              <PlaylistSourceRow
                active={!selectedPlaylist}
                onClick={() => setSelectedPlaylistId(null)}
                title="Каталог"
                subtitle="Случайные треки Spotify или Яндекс Музыки"
                coverUrl={null}
                trailing={
                  <span className="hidden shrink-0 rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] text-white/40 sm:inline-flex">
                    Обычный режим
                  </span>
                }
              />
              {playlists.map((playlist) => {
                const counts = playlistCategoryCounts(playlist.tracks);
                const playable = playlistIsPlayable(playlist.tracks);
                return (
                  <PlaylistSourceRow
                    key={playlist.id}
                    active={selectedPlaylistId === playlist.id}
                    onClick={() => setSelectedPlaylistId(playlist.id)}
                    title={playlist.name}
                    subtitle={`${playlist.tracks.length} треков · Spotify ${counts.SPOTIFY} · Яндекс ${counts.YANDEX}`}
                    coverUrl={playlist.tracks[0]?.coverUrl ?? null}
                    trailing={
                      <span
                        className={clsx(
                          "hidden shrink-0 rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-[0.08em] sm:inline-flex",
                          playable
                            ? "border-spotify/30 bg-spotify/10 text-spotify"
                            : "border-yandex/30 bg-yandex/10 text-yandex",
                        )}
                      >
                        {playable ? "Готов" : "Мало треков"}
                      </span>
                    }
                  />
                );
              })}
            </div>

            {!ready ? (
              <p className="mt-3 text-[10.5px] text-white/30">
                Загружаем сохранённые плейлисты…
              </p>
            ) : playlists.length === 0 ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.012] px-4 py-3">
                <p className="text-[10.5px] text-white/35">
                  Пока нет своих плейлистов — соберите первый.
                </p>
                <Link
                  href="/playlists"
                  className="btn h-9 rounded-full border border-[#b06bff]/35 bg-[#b06bff]/12 px-3 text-[10.5px] font-semibold text-[#d9bbff] hover:border-[#b06bff]/60 hover:text-white active:scale-95"
                >
                  Собрать плейлист
                  <ArrowRight size={12} />
                </Link>
              </div>
            ) : null}

            {selectedPlaylist && !selectedPlaylistPlayable ? (
              <div className="mt-3 rounded-2xl border border-yandex/25 bg-yandex/[0.07] px-4 py-3">
                <p className="text-[10.5px] leading-relaxed text-yandex/85">
                  В плейлисте нужно минимум два трека. Добавьте ещё один трек,
                  чтобы начать игру.
                </p>
                <Link
                  href="/playlists"
                  className="btn mt-2 h-9 rounded-full bg-yandex/15 px-3 text-[10.5px] font-semibold text-yandex hover:bg-yandex/25 active:scale-95"
                >
                  Дособрать плейлист
                </Link>
              </div>
            ) : null}

            <form onSubmit={startPlaylistFromLink} className="mt-4">
              <div className="block">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-white/35">
                  Или вставьте ссылку на плейлист
                </span>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={playlistLink}
                    onChange={(event) => {
                      setPlaylistLink(event.target.value);
                      setPlaylistLinkError(null);
                    }}
                    placeholder="/playlists/play?ids=… или список ID через запятую"
                    aria-label="Ссылка на плейлист"
                    className="field h-10 min-w-0 flex-1 text-[11.5px]"
                    autoComplete="off"
                  />
                  <button
                    type="submit"
                    className="btn h-10 shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04] px-4 text-[11px] font-semibold text-white/65 transition hover:border-white/[0.18] hover:text-white"
                  >
                    <Play size={13} />
                    Играть по ссылке
                  </button>
                </div>
              </div>
              {playlistLinkError ? (
                <p className="mt-2 text-[10.5px] leading-relaxed text-red-300">
                  {playlistLinkError}
                </p>
              ) : (
                <p className="mt-2 text-[10px] leading-relaxed text-white/25">
                  Ссылка откроется с текущим форматом из этого экрана.
                </p>
              )}
            </form>
              </>
            ) : (
              <div className="mt-4 rounded-[20px] border border-[#b06bff]/25 bg-[#b06bff]/[0.06] p-4">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#b06bff]/35 bg-[#b06bff]/12 text-[#c89bff]">
                    <Lock size={16} strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-white">
                      Плейлисты доступны после входа
                    </p>
                    <p className="mt-1 text-[10.5px] leading-relaxed text-white/40">
                      Свои наборы треков и игра по ссылке — только для
                      авторизованных игроков. Обычный режим с каталогом доступен
                      без аккаунта.
                    </p>
                  </div>
                </div>
                <Link
                  href="/login?callbackUrl=/modes"
                  className="btn mt-3 h-9 w-full rounded-full bg-[#b06bff] text-[11px] font-black text-[#12061c] active:scale-95"
                >
                  Войти и играть по плейлистам
                  <ArrowRight size={12} />
                </Link>
              </div>
            )}
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Платформа</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Откуда берём данные и какое число сравниваем.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">02</span>
            </div>

            {selectedPlaylist ? (
              <div className="mt-4 flex items-start gap-3 rounded-[20px] border border-[#b06bff]/30 bg-[#b06bff]/[0.07] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#b06bff]/40 bg-[#b06bff]/15 text-[#c89bff]">
                  <Layers size={18} strokeWidth={1.9} />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-white">
                    Spotify + Яндекс
                  </p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-white/40">
                    Платформа определяется плейлистом. В каждом раунде обе
                    карточки берутся с одной платформы, поэтому Spotify-стримы и
                    слушатели Яндекса не смешиваются.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {SOLO_FEEDS.map((feed) => {
                  const meta = FEED_META[feed];
                  return (
                    <OptionCard
                      key={feed}
                      active={config.feed === feed}
                      onClick={() => update({ feed })}
                      title={meta.label}
                      subtitle={meta.hint}
                      icon={<FeedIcon feed={feed} />}
                      accent={meta.accent}
                    />
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Что сравниваем</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Классические карточки треков или рейтинг артистов.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">03</span>
            </div>

            {selectedPlaylist ? (
              <div className="mt-4 flex items-start gap-3 rounded-[20px] border border-white/[0.08] bg-white/[0.025] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/55">
                  <ListMusic size={18} strokeWidth={1.9} />
                </span>
                <div>
                  <p className="text-[13px] font-bold text-white">Треки</p>
                  <p className="mt-1 text-[10.5px] leading-relaxed text-white/40">
                    Плейлисты состоят из треков, поэтому тип сравнения
                    фиксирован. Артисты доступны в обычном режиме с каталогом.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {GAME_KINDS.map((kind) => {
                  const meta = GAME_KIND_META[kind];
                  return (
                    <OptionCard
                      key={kind}
                      active={config.kind === kind}
                      onClick={() => update({ kind })}
                      title={meta.label}
                      subtitle={meta.hint}
                      icon={
                        kind === "TRACKS" ? (
                          <ListMusic size={18} strokeWidth={1.9} />
                        ) : (
                          <Mic2 size={18} strokeWidth={1.9} />
                        )
                      }
                      accent={feedMeta.accent}
                    />
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Формат</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Как заканчивается забег и сколько ошибок можно допустить.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">04</span>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {GAME_MODES.map((mode) => {
                const meta = GAME_MODE_META[mode];
                return (
                  <OptionCard
                    key={mode}
                    active={config.mode === mode}
                    onClick={() => update({ mode })}
                    title={meta.label}
                    subtitle={meta.hint}
                    icon={
                      mode === "SURVIVAL" ? (
                        <Flame size={18} strokeWidth={1.9} />
                      ) : (
                        <Flag size={18} strokeWidth={1.9} />
                      )
                    }
                    accent={feedMeta.accent}
                  />
                );
              })}
            </div>

            {isMarathon ? (
              <div className="mt-4 grid gap-4 rounded-[20px] border border-white/[0.07] bg-white/[0.018] p-4 sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white/45">
                    <Flag size={12} />
                    Раундов
                  </p>
                  <div className="mt-2 flex gap-2">
                    {MARATHON_ROUND_OPTIONS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => update({ rounds: value })}
                        className={clsx(
                          "h-10 flex-1 rounded-xl border text-[12px] font-bold transition active:scale-95",
                          config.rounds === value
                            ? "border-white/20 bg-white/[0.1] text-white"
                            : "border-white/[0.07] bg-white/[0.02] text-white/40 hover:text-white/75",
                        )}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white/45">
                    <Heart size={12} />
                    Жизни
                  </p>
                  <div className="mt-2 flex gap-2">
                    {MARATHON_LIFE_OPTIONS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => update({ lives: value })}
                        className={clsx(
                          "h-10 flex-1 rounded-xl border text-[12px] font-bold transition active:scale-95",
                          config.lives === value
                            ? "border-white/20 bg-white/[0.1] text-white"
                            : "border-white/[0.07] bg-white/[0.02] text-white/40 hover:text-white/75",
                        )}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Настройки</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Звук и анимации интерфейса.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">05</span>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  const next = !muted;
                  setSoundMuted(next);
                  setMutedState(next);
                }}
                className="flex items-center justify-between gap-4 rounded-[18px] border border-white/[0.07] bg-white/[0.018] p-4 text-left transition hover:border-white/[0.14]"
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/55">
                    {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                  </span>
                  <span>
                    <span className="block text-[12.5px] font-bold text-white">Звук</span>
                    <span className="mt-0.5 block text-[10px] text-white/35">
                      {muted ? "Выключен" : "Включён"}
                    </span>
                  </span>
                </span>
                <span
                  className={clsx(
                    "relative h-6 w-10 rounded-full transition",
                    muted ? "bg-white/[0.08]" : "bg-spotify/80",
                  )}
                >
                  <span
                    className={clsx(
                      "absolute top-1 h-4 w-4 rounded-full bg-white transition",
                      muted ? "left-1" : "left-5",
                    )}
                  />
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !animations;
                  setAnimations(next);
                  applyMotionPreference(next);
                }}
                className="flex items-center justify-between gap-4 rounded-[18px] border border-white/[0.07] bg-white/[0.018] p-4 text-left transition hover:border-white/[0.14]"
              >
                <span className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/55">
                    <Sparkles size={17} />
                  </span>
                  <span>
                    <span className="block text-[12.5px] font-bold text-white">
                      Анимации
                    </span>
                    <span className="mt-0.5 block text-[10px] text-white/35">
                      {animations ? "Включены" : "Отключены"}
                    </span>
                  </span>
                </span>
                <span
                  className={clsx(
                    "relative h-6 w-10 rounded-full transition",
                    animations ? "bg-spotify/80" : "bg-white/[0.08]",
                  )}
                >
                  <span
                    className={clsx(
                      "absolute top-1 h-4 w-4 rounded-full bg-white transition",
                      animations ? "left-5" : "left-1",
                    )}
                  />
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={reset}
              className="mt-3 inline-flex items-center gap-1.5 text-[10.5px] font-medium text-white/30 transition hover:text-white/70"
            >
              <RotateCcw size={11} />
              Сбросить настройки
            </button>
          </section>
        </div>

        <aside className="xl:sticky xl:top-24">
          <div className="overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#0c0e12]/90 shadow-[0_30px_90px_-40px_rgba(0,0,0,0.9)] backdrop-blur-md">
            <div
              className="h-1.5 w-full"
              style={{
                background: `linear-gradient(90deg, ${feedMeta.accent}, transparent)`,
              }}
            />
            <div className="p-4 sm:p-6">
              <div className="flex items-center justify-between">
                <p className="text-[14px] font-bold text-white">Твоя игра</p>
                <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/45">
                  <Settings size={16} />
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {selectedPlaylist ? (
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#b06bff]/40 bg-[#b06bff]/12 text-[#c89bff]">
                      <ListMusic size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold text-white">
                        {selectedPlaylist.name}
                      </p>
                      <p className="text-[10px] text-white/35">
                        {selectedPlaylist.tracks.length} треков · Spotify{" "}
                        {selectedPlaylistCounts?.SPOTIFY ?? 0} · Яндекс{" "}
                        {selectedPlaylistCounts?.YANDEX ?? 0}
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-3">
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full border"
                        style={{
                          borderColor: `${feedMeta.accent}55`,
                          background: feedMeta.accentSoft,
                          color: feedMeta.accent,
                        }}
                      >
                        <FeedIcon feed={config.feed} size={15} />
                      </span>
                      <div>
                        <p className="text-[12px] font-semibold text-white">{feedMeta.label}</p>
                        <p className="text-[10px] text-white/35">{feedMeta.shortLabel}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-white/50">
                        {config.kind === "TRACKS" ? (
                          <ListMusic size={15} />
                        ) : (
                          <Mic2 size={15} />
                        )}
                      </span>
                      <div>
                        <p className="text-[12px] font-semibold text-white">{kindMeta.label}</p>
                        <p className="text-[10px] text-white/35">{kindMeta.shortLabel}</p>
                      </div>
                    </div>
                  </>
                )}

                <div className="flex items-center gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/[0.08] bg-white/[0.03] text-white/50">
                    {isMarathon ? <Flag size={15} /> : <Flame size={15} />}
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-white">{modeMeta.label}</p>
                    <p className="text-[10px] text-white/35">
                      {isMarathon
                        ? `${pluralRounds(config.rounds)} · ${pluralLives(config.lives)}`
                        : modeMeta.shortLabel}
                    </p>
                  </div>
                </div>
              </div>

              <div className="my-5 h-px bg-white/[0.06]" />

              <p className="text-[11px] leading-relaxed text-white/36">
                {selectedPlaylist && !selectedPlaylistPlayable
                  ? "Для запуска нужно минимум два трека. Дособерите плейлист."
                  : isMarathon
                    ? "Забег закончится после последнего раунда или когда закончатся жизни."
                    : "Забег закончится после первой ошибки. Чем длиннее серия, тем выше рекорд."}
              </p>

              {canStart ? (
                <Link
                  href={playHref}
                  style={{
                    background: "var(--button-gradient, var(--theme-accent))",
                    color: "var(--button-text)",
                    boxShadow: "0 14px 38px -8px var(--button-glow)",
                  }}
                  className="btn mt-5 h-[52px] w-full rounded-full text-[14px] font-black transition hover:scale-[1.015]"
                >
                  {selectedPlaylist ? (
                    <>
                      <Play size={16} fill="currentColor" />
                      Играть по плейлисту
                    </>
                  ) : (
                    <>
                      Начать игру
                      <ArrowRight size={16} />
                    </>
                  )}
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="btn mt-5 h-[52px] w-full rounded-full bg-white/[0.05] text-[12px] font-bold text-white/30"
                >
                  Плейлист пока не готов
                </button>
              )}

              <Link
                href="/leaderboard"
                className="btn mt-2 h-10 w-full rounded-full bg-white/[0.04] text-[11.5px] font-semibold text-white/55 hover:bg-white/[0.08] hover:text-white"
              >
                <Trophy size={14} />
                Таблица рекордов
              </Link>

              <p className="mt-4 text-center text-[9.5px] leading-relaxed text-white/22">
                Настройки хранятся локально и не требуют входа в аккаунт.
              </p>
            </div>
          </div>
        </aside>
      </div>

      <section className="mt-5 flex flex-col gap-4 rounded-[26px] border border-[#b06bff]/25 bg-[#12091c]/55 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#b06bff]/15 text-[#c89bff]">
            <ListMusic size={18} />
          </span>
          <div>
            <p className="text-[14px] font-bold text-white">
              {canUsePlaylists
                ? "Свой плейлист — прямо из режимов"
                : "Плейлисты и онлайн — после входа"}
            </p>
            <p className="mt-1 max-w-[700px] text-[11.5px] leading-relaxed text-white/40">
              {canUsePlaylists
                ? "Соберите набор из треков каталога с реальной статистикой, выберите его на этом экране и запускайте с текущим форматом. Ссылку можно отправить другу для дуэли или встречи."
                : "Обычная игра доступна без аккаунта. Войдите, чтобы собирать плейлисты, сохранять результаты и играть онлайн с друзьями."}
            </p>
          </div>
        </div>
        <Link
          href={canUsePlaylists ? "/playlists" : "/login?callbackUrl=/modes"}
          className="btn h-10 shrink-0 rounded-full border border-[#b06bff]/35 bg-[#b06bff]/12 px-4 text-[11.5px] font-semibold text-[#d9bbff] transition hover:border-[#b06bff]/60 hover:text-white"
        >
          {canUsePlaylists ? "Собрать плейлист" : "Войти"}
          <ArrowRight size={13} />
        </Link>
      </section>

      {/* Sticky mobile start CTA */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#070709]/95 px-4 pt-3 backdrop-blur-md xl:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-semibold text-white">
              {modeMeta.label}
              {isMarathon ? ` · ${pluralLives(config.lives)}` : ""}
            </p>
            <p className="truncate text-[10px] text-white/35">
              {selectedPlaylist
                ? selectedPlaylist.name
                : `${feedMeta.label} · ${kindMeta.label}`}
            </p>
          </div>
          {canStart ? (
            <Link
              href={playHref}
              style={{
                background: "var(--button-gradient, var(--theme-accent))",
                color: "var(--button-text)",
                boxShadow: "0 14px 38px -8px var(--button-glow)",
              }}
              className="btn h-11 shrink-0 rounded-full px-5 text-[13px] font-black active:scale-95"
            >
              {selectedPlaylist ? "Играть" : "Начать"}
              <ArrowRight size={15} />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="btn h-11 shrink-0 rounded-full bg-white/[0.05] px-4 text-[12px] font-bold text-white/30"
            >
              Не готово
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
