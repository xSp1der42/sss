import type { OnlineRoom } from "@/lib/online-room-store";
import type { RoundResponse } from "@/lib/types";

export async function generateOnlineRound(
  origin: string,
  room: OnlineRoom,
  exclude: string[] = [],
): Promise<RoundResponse> {
  const params = new URLSearchParams({
    feed: room.config.feed,
    kind: room.config.kind,
  });
  if (room.config.playlistIds.length > 0) {
    params.set("playlist", room.config.playlistIds.join(","));
  }
  if (exclude.length > 0) {
    params.set("exclude", exclude.join(","));
  }
  const response = await fetch(`${origin}/api/game/round?${params.toString()}`, {
    cache: "no-store",
  });
  const data = (await response.json()) as RoundResponse & { error?: string };
  if (!response.ok) {
    throw new Error(data.error ?? "Не удалось создать раунд");
  }
  return data;
}
