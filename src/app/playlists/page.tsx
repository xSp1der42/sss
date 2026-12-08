import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PlaylistLobby } from "@/components/playlists/playlist-lobby";
import { currentUser } from "@/lib/api-auth";

export const metadata: Metadata = {
  title: "Плейлисты — БОЛЬШЕ / МЕНЬШЕ",
  description:
    "Соберите собственный плейлист из треков Spotify и Яндекс Музыки с реальной статистикой и играйте в больше или меньше по своему набору.",
};

export default async function PlaylistsPage() {
  const user = await currentUser();
  if (!user) {
    redirect("/login?callbackUrl=/playlists");
  }

  return <PlaylistLobby />;
}
