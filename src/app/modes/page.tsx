import type { Metadata } from "next";

import { ModeLobby } from "@/components/modes/mode-lobby";

export const metadata: Metadata = {
  title: "Режимы и настройки — БОЛЬШЕ / МЕНЬШЕ",
  description:
    "Соберите свою игру: Spotify или Яндекс Музыка, треки или артисты, режим до поражения или марафон с жизнями.",
};

export default function ModesPage() {
  return <ModeLobby />;
}
