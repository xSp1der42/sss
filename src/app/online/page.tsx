import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { OnlineLobby } from "@/components/online/online-lobby";
import { currentUser } from "@/lib/api-auth";
import {
  MARATHON_LIFE_OPTIONS,
  isGameFeed,
  isGameKind,
  isGameMode,
  type GameConfig,
} from "@/lib/game-config";
import {
  DEFAULT_ONLINE_CONFIG,
  ONLINE_ROUND_OPTIONS,
  isOnlineRoundOption,
} from "@/lib/online";
import { parsePlaylistIds } from "@/lib/playlists";

export const metadata: Metadata = {
  title: "Онлайн — БОЛЬШЕ / МЕНЬШЕ",
  description:
    "Онлайн-режим игры БОЛЬШЕ / МЕНЬШЕ: комнаты друзей, общий код и одинаковые раунды для всех участников.",
};

type OnlineParams = Record<string, string | string[] | undefined>;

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

export default async function OnlinePage({
  searchParams = {},
}: {
  searchParams?: OnlineParams;
}) {
  const user = await currentUser();
  if (!user) {
    redirect("/login?callbackUrl=/online");
  }

  const roomParam = firstValue(searchParams.room);
  const room = roomParam
    ? roomParam.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6)
    : null;

  const playlistIds = parsePlaylistIds(
    firstValue(searchParams.playlists) ??
      firstValue(searchParams.ids) ??
      firstValue(searchParams.playlist),
  );

  const hasConfig =
    searchParams.feed !== undefined ||
    searchParams.kind !== undefined ||
    searchParams.mode !== undefined ||
    searchParams.rounds !== undefined ||
    searchParams.lives !== undefined;

  const config: GameConfig | null = hasConfig
    ? {
        feed: isGameFeed(firstValue(searchParams.feed))
          ? (firstValue(searchParams.feed) as GameConfig["feed"])
          : DEFAULT_ONLINE_CONFIG.feed,
        kind: isGameKind(firstValue(searchParams.kind))
          ? (firstValue(searchParams.kind) as GameConfig["kind"])
          : DEFAULT_ONLINE_CONFIG.kind,
        mode: isGameMode(firstValue(searchParams.mode))
          ? (firstValue(searchParams.mode) as GameConfig["mode"])
          : DEFAULT_ONLINE_CONFIG.mode,
        rounds: numericOption(
          firstValue(searchParams.rounds),
          ONLINE_ROUND_OPTIONS,
          DEFAULT_ONLINE_CONFIG.rounds,
        ),
        lives: numericOption(
          firstValue(searchParams.lives),
          MARATHON_LIFE_OPTIONS,
          DEFAULT_ONLINE_CONFIG.lives,
        ),
      }
    : null;

  return (
    <OnlineLobby
      initialRoom={room && room.length >= 4 ? room : null}
      initialConfig={config}
      initialPlaylistIds={playlistIds}
      playerName={user.name ?? "Игрок"}
    />
  );
}
