import type { Metadata } from "next";

import { PlaylistLobby } from "@/components/playlists/playlist-lobby";

export const metadata: Metadata = {
  title: "Плейлисты — БОЛЬШЕ / МЕНЬШЕ",
  description:
    "Соберите собственный плейлист из любых треков Spotify и Яндекс Музыки от 1 млн прослушиваний и играйте в больше или меньше по своему набору.",
};

export default function PlaylistsPage() {
  return <PlaylistLobby />;
}
