import type { Metadata, Viewport } from "next";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Providers } from "@/components/providers";
import { ThemeProvider } from "@/components/theme-provider";

import "./globals.css";

export const metadata: Metadata = {
  title: "БОЛЬШЕ / МЕНЬШЕ — музыкальная игра",
  description:
    "Угадайте, у кого больше стримов, слушателей и прослушиваний: Spotify или Яндекс Музыка. Треки и артисты, режим до поражения, марафон с жизнями и свои плейлисты.",
  applicationName: "БОЛЬШЕ / МЕНЬШЕ",
  keywords: [
    "музыка",
    "игра",
    "spotify",
    "яндекс музыка",
    "артисты",
    "стримы",
    "higher or lower",
  ],
  openGraph: {
    title: "БОЛЬШЕ / МЕНЬШЕ",
    description:
      "Музыкальная игра на реальных данных: Spotify и Яндекс Музыка, треки и артисты, марафон с жизнями и собственные плейлисты.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#080808",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800&family=Unbounded:wght@500;600;700;800;900&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div className="app-bg" aria-hidden />
        <Providers>
          <ThemeProvider>
            <div className="relative z-10 flex min-h-dvh flex-col">
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </div>
          </ThemeProvider>
        </Providers>
      </body>
    </html>
  );
}
