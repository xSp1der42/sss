import type { Metadata } from "next";

import { ModeLobby } from "@/components/modes/mode-lobby";
import { currentUser } from "@/lib/api-auth";

export const metadata: Metadata = {
  title: "Режимы и настройки — БОЛЬШЕ / МЕНЬШЕ",
  description:
    "Соберите свою игру: Spotify или Яндекс Музыка, треки или артисты, режим до поражения или марафон с жизнями.",
};

export default async function ModesPage() {
  const user = await currentUser();
  return <ModeLobby canUsePlaylists={!!user} />;
}
