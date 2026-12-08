import { ArrowLeft, ListMusic } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { Game } from "@/components/game/game";
import { PlaylistPlayTracker } from "@/components/playlists/playlist-play-tracker";
import { SharedPlaylistBar } from "@/components/playlists/shared-playlist-bar";
import { currentUser } from "@/lib/api-auth";
import { DEFAULT_GAME_CONFIG, type GameConfig } from "@/lib/game-config";
import {
  parsePlaylistIds,
  playlistFingerprint,
  playlistSettingsFromParams,
  type PlaylistSettings,
  type PlaylistTrack,
} from "@/lib/playlists";
import { getCatalogTracksByIds } from "@/lib/track-catalog";

export const metadata: Metadata = {
  title: "Игра по плейлисту — БОЛЬШЕ / МЕНЬШЕ",
  description:
    "Игра больше или меньше по своему плейлисту: треки Spotify и Яндекс Музыки, общий формат из режимов и личный рекорд на устройстве.",
};

export const dynamic = "force-dynamic";

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="shell pb-14 pt-8 sm:pt-12">
      <Link
        href="/playlists"
        className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-white/45 transition hover:text-white"
      >
        <ArrowLeft size={13} />
        К плейлистам
      </Link>

      <div className="mx-auto mt-8 max-w-[620px] rounded-[28px] border border-white/[0.08] bg-[#0c0e12]/85 p-8 text-center backdrop-blur-md">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-white/30">
          <ListMusic size={26} strokeWidth={1.5} />
        </span>
        <h1 className="mt-4 text-[22px] font-bold text-white">
          Плейлист не готов к игре
        </h1>
        <p className="mx-auto mt-2 max-w-[460px] text-[12.5px] leading-relaxed text-white/40">
          {message}
        </p>
        <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/playlists"
            className="btn h-11 rounded-full bg-[#b06bff] px-6 text-[12px] font-black text-[#12061c]"
          >
            <ListMusic size={15} />
            Мои плейлисты
          </Link>
          <Link
            href="/modes"
            className="btn h-11 rounded-full border border-white/[0.08] bg-white/[0.03] px-6 text-[12px] font-semibold text-white/55 hover:border-white/[0.16] hover:text-white"
          >
            Обычные режимы
          </Link>
        </div>
      </div>
    </div>
  );
}

export default async function PlaylistPlayPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const user = await currentUser();
  if (!user) {
    const query = new URLSearchParams(
      searchParams as Record<string, string>,
    ).toString();
    redirect(
      `/login?callbackUrl=${encodeURIComponent(
        `/playlists/play${query ? `?${query}` : ""}`,
      )}`,
    );
  }

  const ids = parsePlaylistIds(searchParams.ids ?? searchParams.playlist);
  const settings: PlaylistSettings = playlistSettingsFromParams(searchParams);
  const name =
    firstValue(searchParams.name)?.trim().slice(0, 80) || "Общий плейлист";
  const communityPlaylistId =
    firstValue(searchParams.community)?.trim().slice(0, 80) || null;

  const resolved = await getCatalogTracksByIds(ids);

  if (resolved.length < 2) {
    return (
      <EmptyState
        message={
          ids.length === 0
            ? "В ссылке нет списка треков. Откройте свой плейлист и скопируйте ссылку заново."
            : "В ссылке меньше двух доступных треков из каталога. Возможно, часть треков была удалена."
        }
      />
    );
  }

  const tracks: PlaylistTrack[] = resolved.map((track) => ({
    id: track.id,
    title: track.title,
    artist: track.artist,
    coverUrl: track.coverUrl,
    category: track.category,
    streams: track.streams,
  }));

  const trackIds = tracks.map((track) => track.id);
  const config: GameConfig = {
    ...DEFAULT_GAME_CONFIG,
    feed: "MIX",
    kind: "TRACKS",
    mode: settings.mode,
    rounds: settings.rounds,
    lives: settings.lives,
  };
  const fingerprint = playlistFingerprint(trackIds);

  return (
    <>
      {communityPlaylistId ? (
        <PlaylistPlayTracker playlistId={communityPlaylistId} />
      ) : null}
      <SharedPlaylistBar name={name} tracks={tracks} settings={settings} />
      <Game
        key={`${fingerprint}:${settings.mode}:${settings.rounds}:${settings.lives}`}
        initialConfig={config}
        playlist={{ name, trackIds }}
      />
    </>
  );
}
