"use client";

import { useState } from "react";

import { DmcaModal } from "@/components/dmca-modal";

export function SiteFooter() {
  const [dmcaOpen, setDmcaOpen] = useState(false);

  return (
    <>
      <footer className="mt-2 border-t border-white/[0.06]" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="shell flex flex-col gap-3 py-3.5 text-[11px] text-white/35 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="font-display text-[11px] font-bold italic tracking-[-0.02em] text-white/55">
              © 2026 БОЛЬШЕ<span className="not-italic text-spotify">/</span>
              <span>меньше</span>
            </span>
            <span className="text-white/15">•</span>
            <button
              type="button"
              onClick={() => setDmcaOpen(true)}
              className="text-white/35 underline-offset-4 transition hover:text-white hover:underline"
            >
              Правообладателям / DMCA
            </button>
          </div>

          <p className="flex items-center gap-2 text-white/40">
            <span className="h-1.5 w-1.5 rounded-full bg-spotify/80" />
            Данные обновляются ежедневно
          </p>
        </div>
      </footer>

      <DmcaModal open={dmcaOpen} onClose={() => setDmcaOpen(false)} />
    </>
  );
}
