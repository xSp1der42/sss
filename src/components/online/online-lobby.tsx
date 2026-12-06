"use client";

import {
  ArrowRight,
  AudioLines,
  Check,
  Copy,
  Disc3,
  Flag,
  Flame,
  Heart,
  Layers,
  Link2,
  ListMusic,
  LogIn,
  LogOut,
  Play,
  Mic2,
  Radio,
  Sparkles,
  Swords,
  Users,
  Wifi,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";

import {
  FEED_META,
  GAME_FEEDS,
  GAME_KIND_META,
  GAME_KINDS,
  GAME_MODE_META,
  GAME_MODES,
  MARATHON_LIFE_OPTIONS,
  gameConfigToQuery,
  type GameConfig,
  type GameFeed,
} from "@/lib/game-config";
import {
  DEFAULT_ONLINE_CONFIG,
  applyOnlineRoundChoice,
  onlineRoundChoice,
  ONLINE_ROUND_CHOICES,
  readOnlineConfig,
  writeOnlineConfig,
} from "@/lib/online";
import { OnlineRoom } from "@/components/online/online-room";
import { readPlaylists, type Playlist } from "@/lib/playlists";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeRoomCode(): string {
  let code = "";
  try {
    const values = new Uint32Array(5);
    crypto.getRandomValues(values);
    code = [...values].map((value) => CODE_ALPHABET[value % CODE_ALPHABET.length]).join("");
  } catch {
    code = Array.from({ length: 5 }, () =>
      CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)],
    ).join("");
  }
  return code;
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
  icon: ReactNode;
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
        <span className="block text-[13px] font-bold leading-tight text-white">{title}</span>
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

export function OnlineLobby({
  initialRoom,
  initialConfig,
  initialPlaylistIds = [],
}: {
  initialRoom: string | null;
  initialConfig: GameConfig | null;
  initialPlaylistIds?: string[] | null;
}) {
  const [config, setConfig] = useState<GameConfig>(
    initialConfig ?? DEFAULT_ONLINE_CONFIG,
  );
  const [joinCode, setJoinCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylistIds, setSelectedPlaylistIds] = useState<string[]>(
    initialPlaylistIds ?? [],
  );
  const [roundTime, setRoundTime] = useState(15);
  const [playerId, setPlayerId] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [roomCode, setRoomCode] = useState<string | null>(initialRoom);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let id = window.localStorage.getItem("hol:playerId");
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem("hol:playerId", id);
    }
    setPlayerId(id);
    const name = window.localStorage.getItem("hol:playerName") || "Игрок";
    setPlayerName(name);
  }, []);

  useEffect(() => {
    if (!initialConfig) {
      setConfig(readOnlineConfig());
    }
    setPlaylists(readPlaylists());
    if (initialPlaylistIds && initialPlaylistIds.length > 0) {
      setSelectedPlaylistIds(initialPlaylistIds);
    }
    setReady(true);
  }, [initialConfig, initialPlaylistIds]);

  useEffect(() => {
    if (!ready) return;
    writeOnlineConfig(config);
  }, [config, ready]);

  const shareQuery = useMemo(() => {
    const params = new URLSearchParams(gameConfigToQuery(config));
    if (roomCode) params.set("room", roomCode);
    if (selectedPlaylistIds.length > 0) {
      params.set("playlists", selectedPlaylistIds.join(","));
    }
    return params.toString();
  }, [roomCode, config, selectedPlaylistIds]);
  const sharePath = roomCode ? `/online?${shareQuery}` : "/online";

  useEffect(() => {
    if (typeof window === "undefined") return;
    const path = roomCode ? sharePath : "/online";
    window.history.replaceState(null, "", path);
  }, [roomCode, sharePath]);

  const feedMeta = FEED_META[config.feed];
  const kindMeta = GAME_KIND_META[config.kind];
  const modeMeta = GAME_MODE_META[config.mode];
  const isMarathon = config.mode === "MARATHON";

  const selectedPlaylists = useMemo(
    () => playlists.filter((playlist) => selectedPlaylistIds.includes(playlist.id)),
    [playlists, selectedPlaylistIds],
  );
  const combinedPlaylistTrackIds = useMemo(
    () =>
      [...
        new Set(selectedPlaylists.flatMap((playlist) => playlist.tracks.map((track) => track.id))),
      ],
    [selectedPlaylists],
  );
  const selectedPlaylistsPlayable = combinedPlaylistTrackIds.length >= 2;

  const update = (patch: Partial<GameConfig>) => {
    setConfig((current) => ({ ...current, ...patch }));
  };

  const leaveRoom = () => {
    setRoomCode(null);
    setCopied(false);
  };

  const createRoom = async () => {
    if (!playerId) return;
    try {
      const res = await fetch("/api/online/rooms", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          playerId,
          name: playerName,
          config: {
            feed: config.feed,
            kind: config.kind,
            mode: config.mode,
            rounds: config.rounds,
            lives: config.lives,
            roundTime,
            playlistIds: combinedPlaylistTrackIds,
          },
        }),
      });
      const data = (await res.json()) as { room?: { code: string }; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Не удалось создать комнату");
      if (data.room?.code) setRoomCode(data.room.code);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка");
    }
  };

  const joinRoom = async () => {
    const code = joinCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (code.length < 4 || !playerId) return;
    try {
      const res = await fetch(`/api/online/rooms/${code}/join`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ playerId, name: playerName }),
      });
      const data = (await res.json()) as { room?: { code: string }; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Не удалось войти");
      if (data.room?.code) setRoomCode(data.room.code);
      setJoinCode("");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Ошибка");
    }
  };

  if (roomCode && playerId) {
    return (
      <OnlineRoom
        code={roomCode}
        identity={{ id: playerId, name: playerName }}
        onLeave={leaveRoom}
      />
    );
  }

  return (
    <div className="shell pb-28 pt-6 sm:pt-10 xl:pb-14">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow flex items-center gap-2">
            <Radio size={11} />
            Онлайн · бета
          </p>
          <h1 className="mt-2 font-display text-[clamp(38px,6vw,76px)] font-black italic leading-[0.9] tracking-[-0.045em]">
            <span className="text-white">Играйте</span>{" "}
            <span style={{ color: feedMeta.accent }}>до 10 игроков</span>
          </h1>
          <p className="mt-3 max-w-[680px] text-[14px] leading-relaxed text-white/50 sm:text-[15px]">
            Соберите комнату, выберите платформу и отправьте ссылку другу. Здесь
            можно сравнить Spotify, Яндекс Музыку или микс обеих платформ.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
            {feedMeta.label}
          </span>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
            {kindMeta.label}
          </span>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
            {modeMeta.label}
          </span>
        </div>
      </div>

      <div className="mt-8 grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(300px,0.85fr)]">
        <div className="space-y-4">
          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Платформа</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Микс доступен только в онлайне и плейлистах.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">01</span>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
              {GAME_FEEDS.map((feed) => {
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
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Что сравниваем</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Одинаковые раунды для всех игроков комнаты.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">02</span>
            </div>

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
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Формат</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Как заканчивается матч и сколько ошибок можно допустить.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">03</span>
            </div>

            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {GAME_MODES.map((mode) => {
                const meta = GAME_MODE_META[mode];
                return (
                  <OptionCard
                    key={mode}
                    active={config.mode === mode}
                    onClick={() =>
                      setConfig((current) =>
                        applyOnlineRoundChoice(
                          current,
                          mode === "SURVIVAL"
                            ? "UNLIMITED"
                            : onlineRoundChoice(current) === "UNLIMITED"
                              ? 10
                              : onlineRoundChoice(current),
                        ),
                      )
                    }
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

            <div className="mt-4 grid gap-4 rounded-[20px] border border-white/[0.07] bg-white/[0.018] p-4 sm:grid-cols-2">
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-white/45">
                    <Flag size={12} />
                    Раундов
                  </p>
                  <div className="mt-2 flex gap-2">
                    {ONLINE_ROUND_CHOICES.map((choice) => (
                      <button
                        key={choice}
                        type="button"
                        onClick={() =>
                          setConfig((current) =>
                            applyOnlineRoundChoice(current, choice),
                          )
                        }
                        className={clsx(
                          "h-10 flex-1 rounded-xl border text-[12px] font-bold transition active:scale-95",
                          onlineRoundChoice(config) === choice
                            ? "border-white/20 bg-white/[0.1] text-white"
                            : "border-white/[0.07] bg-white/[0.02] text-white/40 hover:text-white/75",
                        )}
                      >
                        {choice === "UNLIMITED" ? "∞" : choice}
                      </button>
                    ))}
                  </div>
                </div>

                {isMarathon ? (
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
              ) : null}
              </div>
          </section>

          <section className="rounded-[26px] border border-white/[0.08] bg-[#0c0e12]/80 p-5 backdrop-blur-md sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[15px] font-bold text-white">Плейлисты для игры</p>
                <p className="mt-1 text-[11px] leading-relaxed text-white/38">
                  Выберите несколько своих плейлистов — раунды будут собираться
                  случайно из всех их треков.
                </p>
              </div>
              <span className="font-mono text-[10px] text-white/25">
                {selectedPlaylistIds.length}
              </span>
            </div>

            {playlists.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.012] px-5 py-6 text-center text-[12px] text-white/35">
                Сначала создайте плейлисты в разделе «Плейлисты».
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {playlists.map((playlist) => {
                  const selected = selectedPlaylistIds.includes(playlist.id);
                  return (
                    <button
                      key={playlist.id}
                      type="button"
                      onClick={() =>
                        setSelectedPlaylistIds((current) =>
                          current.includes(playlist.id)
                            ? current.filter((id) => id !== playlist.id)
                            : [...current, playlist.id],
                        )
                      }
                      className={clsx(
                        "flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition",
                        selected
                          ? "border-white/20 bg-white/[0.08] text-white"
                          : "border-white/[0.07] bg-white/[0.018] text-white/55 hover:border-white/[0.14] hover:text-white",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[13px] font-semibold">
                          {playlist.name}
                        </span>
                        <span className="mt-0.5 block text-[10.5px] text-white/35">
                          {playlist.tracks.length} треков
                        </span>
                      </span>
                      {selected ? <Check size={15} className="shrink-0" /> : null}
                    </button>
                  );
                })}
              </div>
            )}

            {selectedPlaylists.length > 0 ? (
              <div className="mt-4 space-y-3 rounded-2xl border border-white/[0.06] bg-white/[0.018] p-4">
                <p className="text-[11px] text-white/45">
                  Выбрано треков: {combinedPlaylistTrackIds.length}
                  {selectedPlaylistsPlayable ? "" : " · нужно минимум два трека"}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (!selectedPlaylistsPlayable || typeof window === "undefined") return;
                    const params = new URLSearchParams();
                    params.set("ids", combinedPlaylistTrackIds.join(","));
                    params.set(
                      "name",
                      selectedPlaylists.map((playlist) => playlist.name).join(" + ").slice(0, 80),
                    );
                    params.set("mode", config.mode);
                    params.set("rounds", String(config.rounds));
                    params.set("lives", String(config.lives));
                    window.location.href = `/playlists/play?${params.toString()}`;
                  }}
                  disabled={!selectedPlaylistsPlayable}
                  className="btn h-11 w-full rounded-full bg-[#b06bff] text-[12px] font-black text-[#12061c] shadow-[0_10px_28px_-10px_rgba(176,107,255,0.65)] transition hover:scale-[1.015] disabled:opacity-35"
                >
                  <Play size={14} fill="currentColor" />
                  Играть по выбранным плейлистам
                </button>
              </div>
            ) : null}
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
              <p className="text-[14px] font-bold text-white">Онлайн-комната</p>
              <p className="mt-1 text-[11px] text-white/40">
                До 10 игроков. Раунд: {roundTime} сек.
              </p>

              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/45">
                  Время на раунд
                </p>
                <div className="mt-2 flex gap-2">
                  {[5, 10, 15, 20, 30].map((value) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setRoundTime(value)}
                      className={clsx(
                        "h-10 flex-1 rounded-xl border text-[12px] font-bold transition active:scale-95",
                        roundTime === value
                          ? "border-white/20 bg-white/[0.1] text-white"
                          : "border-white/[0.07] bg-white/[0.02] text-white/40 hover:text-white/75",
                      )}
                    >
                      {value}с
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <button
                  type="button"
                  onClick={() => void createRoom()}
                  className="btn h-[52px] w-full rounded-full text-[14px] font-black"
                  style={{
                    background: "var(--button-gradient, var(--theme-accent))",
                    color: "var(--button-text)",
                    boxShadow: "0 14px 38px -8px var(--button-glow)",
                  }}
                >
                  <Sparkles size={16} />
                  Создать комнату
                </button>

                <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-white/25">
                  <span className="h-px flex-1 bg-white/[0.06]" />
                  или
                  <span className="h-px flex-1 bg-white/[0.06]" />
                </div>

                <div className="space-y-2">
                  <label className="block">
                    <span className="text-[11px] text-white/40">Код комнаты</span>
                    <input
                      value={joinCode}
                      onChange={(event) =>
                        setJoinCode(event.target.value.toUpperCase().slice(0, 6))
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") void joinRoom();
                      }}
                      className="field mt-1.5 text-center font-mono text-[16px] uppercase tracking-[0.18em]"
                      placeholder="ABC12"
                      maxLength={6}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => void joinRoom()}
                    disabled={joinCode.trim().length < 4}
                    className="btn btn-ghost h-10 w-full rounded-full text-[12px] font-semibold"
                  >
                    <LogIn size={14} />
                    Войти по коду
                  </button>
                </div>
              </div>

              <div className="my-5 h-px bg-white/[0.06]" />
              <div className="space-y-2.5 text-[11.5px] text-white/50">
                <div className="flex items-center gap-2.5">
                  <Users size={14} className="shrink-0 text-white/30" />
                  До 10 игроков, общий таймер раунда
                </div>
                <div className="flex items-center gap-2.5">
                  <Radio size={14} className="shrink-0 text-white/30" />
                  После ответов всех — показ результатов
                </div>
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-[20px] border border-white/[0.07] bg-white/[0.018] px-4 py-3">
            <span className="text-[11px] text-white/40">Хотите свой плейлист?</span>
            <a
              href="/playlists"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-white/60 transition hover:text-white"
            >
              Собрать
              <ArrowRight size={12} />
            </a>
          </div>
        </aside>
      </div>

      {/* Sticky mobile create-room CTA */}
      <div
        className="fixed inset-x-0 bottom-0 z-30 border-t border-white/[0.08] bg-[#070709]/95 px-4 pt-3 backdrop-blur-md xl:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11.5px] font-semibold text-white">
              Онлайн-комната · до 10 игроков
            </p>
            <p className="truncate text-[10px] text-white/35">
              Раунд: {roundTime} сек. · {feedMeta.label}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void createRoom()}
            className="btn h-11 shrink-0 rounded-full px-5 text-[13px] font-black active:scale-95"
            style={{
              background: "var(--button-gradient, var(--theme-accent))",
              color: "var(--button-text)",
              boxShadow: "0 14px 38px -8px var(--button-glow)",
            }}
          >
            <Sparkles size={15} />
            Создать
          </button>
        </div>
      </div>
    </div>
  );
}
