"use client";

import {
  Home,
  ListMusic,
  LogIn,
  LogOut,
  SlidersHorizontal,
  Trophy,
  UserRound,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import clsx from "clsx";

import { initials } from "@/lib/format";
import {
  applyMotionPreference,
  readGamePreferences,
} from "@/lib/game-config";
import { isMuted, setMuted as setSoundMuted } from "@/lib/sound";

function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="На главную">
      <span className="relative grid h-8 w-8 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-white/40 transition group-hover:border-white/[0.2] group-hover:text-white/60">
        <span className="font-display text-[15px] font-extrabold leading-none">
          /
        </span>
      </span>
      <span className="hidden items-baseline text-[14px] font-display font-extrabold italic leading-none tracking-[-0.03em] sm:flex">
        <span className="text-spotify">БОЛЬШЕ</span>
        <span className="mx-[2px] font-normal not-italic text-white/30">/</span>
        <span className="text-lower font-bold">меньше</span>
      </span>
    </Link>
  );
}

function NavLink({
  href,
  active,
  icon,
  label,
  badge,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
  badge?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "relative inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-2 text-[12px] font-medium transition active:scale-95 sm:h-9 sm:min-w-0 sm:shrink sm:justify-start sm:px-3",
        active
          ? "bg-white/[0.09] text-white"
          : "text-white/50 hover:bg-white/[0.04] hover:text-white/85",
      )}
    >
      <span className={clsx("shrink-0", active ? "text-white" : "text-current")}>{icon}</span>
      <span className="hidden lg:inline">{label}</span>
      {badge ? (
        <span className="hidden rounded-full bg-white/[0.1] px-1.5 py-[2px] text-[8px] font-bold uppercase tracking-[0.08em] text-white/70 sm:inline">
          {badge}
        </span>
      ) : null}
    </Link>
  );
}

function SoundToggle() {
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setMuted(isMuted());
  }, []);

  const toggle = () => {
    const next = !muted;
    setSoundMuted(next);
    setMuted(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={muted ? "Включить звук" : "Выключить звук"}
      aria-pressed={!muted}
      title={muted ? "Включить звук" : "Выключить звук"}
      className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-white/50 transition hover:border-white/[0.18] hover:text-white"
    >
      {muted ? <VolumeX size={15} strokeWidth={1.8} /> : <Volume2 size={15} strokeWidth={1.8} />}
    </button>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const user = session?.user;

  useEffect(() => {
    const preferences = readGamePreferences();
    if (preferences) applyMotionPreference(preferences.animations);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#070709]/90 backdrop-blur-md" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="shell flex h-14 items-center gap-2 sm:h-[60px] sm:gap-3">
        <div className="shrink-0">
          <Logo />
        </div>

        <nav
          aria-label="Главное меню"
          className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto rounded-2xl border border-white/[0.07] bg-white/[0.02] p-1 sm:justify-center sm:gap-1"
        >
          <NavLink
            href="/"
            active={pathname === "/"}
            icon={<Home size={16} strokeWidth={1.9} />}
            label="Главная"
          />
          <NavLink
            href="/playlists"
            active={pathname.startsWith("/playlists")}
            icon={<ListMusic size={16} strokeWidth={1.9} />}
            label="Плейлисты"
          />
          <NavLink
            href="/modes"
            active={pathname === "/modes"}
            icon={<SlidersHorizontal size={16} strokeWidth={1.9} />}
            label="Режимы"
          />
          <NavLink
            href="/online"
            active={pathname === "/online"}
            icon={<Users size={16} strokeWidth={1.9} />}
            label="Онлайн"
            badge="Бета"
          />
          <NavLink
            href="/leaderboard"
            active={pathname === "/leaderboard"}
            icon={<Trophy size={16} strokeWidth={1.9} />}
            label="Лидерборд"
          />
          <NavLink
            href="/profile"
            active={pathname === "/profile"}
            icon={<UserRound size={16} strokeWidth={1.9} />}
            label="Профиль"
          />
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <div className="hidden sm:block">
            <SoundToggle />
          </div>

          {status === "authenticated" && user ? (
            <>
              <Link
                href="/profile"
                aria-label="Открыть профиль"
                className="grid h-9 w-9 place-items-center overflow-hidden rounded-xl border border-white/[0.14] bg-white/[0.05] text-[11px] font-bold text-white transition hover:border-white/[0.3] active:scale-95"
              >
                {user.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={user.image} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(user.name ?? user.email ?? "?")
                )}
              </Link>
              <button
                type="button"
                onClick={() => void signOut({ callbackUrl: "/" })}
                aria-label="Выйти"
                title="Выйти"
                className="hidden h-8 w-8 place-items-center rounded-xl text-white/35 transition hover:bg-white/[0.05] hover:text-white sm:grid"
              >
                <LogOut size={14} strokeWidth={1.8} />
              </button>
            </>
          ) : status === "loading" ? (
            <span className="h-8 w-8 animate-pulse rounded-xl bg-white/[0.05]" />
          ) : (
            <Link
              href="/login"
              aria-label="Войти"
              className="btn btn-primary h-10 px-3 text-[12px] font-semibold active:scale-95 sm:h-9 sm:px-4"
            >
              <LogIn size={14} strokeWidth={2} />
              <span>Войти</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
