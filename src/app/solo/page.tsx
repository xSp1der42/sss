import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Game } from "@/components/game/game";
import { dailyCategory, isPlayableDayKey } from "@/lib/daily";
import {
  DEFAULT_GAME_CONFIG,
  gameConfigFromParams,
  gameConfigToQuery,
  type GameConfig,
} from "@/lib/game-config";

export const metadata: Metadata = {
  title: "Игра — БОЛЬШЕ / МЕНЬШЕ",
  description:
    "Игра: треки и артисты Spotify и Яндекс Музыки, режим до поражения, марафон и настройки сложности.",
};

const GAME_PARAMS = [
  "daily",
  "category",
  "feed",
  "kind",
  "mode",
  "rounds",
  "lives",
] as const;

export default function SoloPage({
  searchParams,
}: {
  searchParams: Record<string, string | string[] | undefined>;
}) {
  const hasGameParams = GAME_PARAMS.some(
    (param) => searchParams[param] !== undefined,
  );
  if (!hasGameParams) redirect("/modes");

  const daily = isPlayableDayKey(searchParams.daily)
    ? (searchParams.daily as string)
    : null;

  const config: GameConfig = daily
    ? {
        ...DEFAULT_GAME_CONFIG,
        feed: dailyCategory(daily),
        kind: "TRACKS",
        mode: "SURVIVAL",
      }
    : gameConfigFromParams(searchParams);

  return (
    <Game
      key={daily ?? gameConfigToQuery(config)}
      initialConfig={config}
      daily={daily}
    />
  );
}
