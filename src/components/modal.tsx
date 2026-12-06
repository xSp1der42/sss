"use client";

import { X } from "lucide-react";
import { useEffect } from "react";

export function Modal({
  open,
  onClose,
  eyebrow,
  title,
  children,
  accent,
  hideClose = false,
  maxWidth = "max-w-lg",
}: {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  children: React.ReactNode;
  accent?: string;
  hideClose?: boolean;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-md animate-fade-in sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !hideClose) onClose();
      }}
    >
      <div
        className={`relative flex max-h-[90svh] w-full ${maxWidth} flex-col overflow-hidden rounded-t-[28px] border border-white/[0.09] bg-[#0d0d10] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)] animate-scale-in sm:max-h-[85vh] sm:rounded-[28px]`}
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -top-28 left-1/2 h-56 w-[120%] -translate-x-1/2 opacity-40 blur-3xl"
          style={{
            background: accent
              ? `radial-gradient(50% 50% at 50% 50%, ${accent}, transparent 70%)`
              : "radial-gradient(50% 50% at 50% 50%, rgba(255,255,255,0.25), transparent 70%)",
          }}
        />
        <div className="relative flex shrink-0 items-start justify-between gap-4 px-5 pt-5 sm:gap-6 sm:px-8 sm:pt-8">
          <div className="min-w-0">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h2 className="mt-2 text-lg font-semibold tracking-[-0.02em] text-paper sm:text-2xl">
              {title}
            </h2>
          </div>
          {hideClose ? null : (
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="-mr-1 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-white/50 transition hover:border-white/20 hover:text-white active:scale-95 sm:h-9 sm:w-9"
            >
              <X size={17} />
            </button>
          )}
        </div>
        <div className="scroll-contain relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4 sm:px-8 sm:pb-8 sm:pt-5">
          {children}
        </div>
      </div>
    </div>
  );
}
