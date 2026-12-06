"use client";

import { Check, Link2, ListPlus, ListMusic } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { formatNumber } from "@/lib/format";
import {
  createPlaylist,
  playlistFingerprint,
  readPlaylists,
  upsertPlaylist,
  type PlaylistSettings,
  type PlaylistTrack,
} from "@/lib/playlists";

type SaveState = "idle" | "saved" | "exists" | "copied";

export function SharedPlaylistBar({
  name,
  tracks,
  settings,
}: {
  name: string;
  tracks: PlaylistTrack[];
  settings: PlaylistSettings;
}) {
  const [state, setState] = useState<SaveState>("idle");

  useEffect(() => {
    const fingerprint = playlistFingerprint(tracks.map((track) => track.id));
    const exists = readPlaylists().some(
      (playlist) =>
        playlist.name === name &&
        playlistFingerprint(playlist.tracks.map((track) => track.id)) ===
          fingerprint,
    );
    if (exists) setState("exists");
  }, [name, tracks]);

  const save = () => {
    const playlist = createPlaylist({
      name,
      description: "Сохранено по ссылке",
      tracks,
      settings,
    });
    upsertPlaylist(playlist);
    setState("saved");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setState("copied");
      window.setTimeout(() => {
        setState((current) => (current === "copied" ? "saved" : current));
      }, 1800);
    } catch {
      window.prompt("Скопируйте ссылку на плейлист", window.location.href);
    }
  };

  return (
    <div className="shell pt-5">
      <div className="flex flex-col gap-3 rounded-[22px] border border-[#b06bff]/25 bg-[#12091c]/70 p-4 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#b06bff]/15 text-[#c89bff]">
            <ListMusic size={18} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-bold text-white">{name}</p>
            <p className="text-[11px] text-white/45">
              Общий плейлист · {formatNumber(tracks.length)} треков ·{" "}
              {settings.mode === "MARATHON"
                ? `марафон ${settings.rounds}×${settings.lives}`
                : "до поражения"}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {state === "exists" || state === "saved" ? (
            <Link
              href="/playlists"
              className="btn h-10 rounded-full border border-spotify/30 bg-spotify/10 px-4 text-[11.5px] font-semibold text-spotify active:scale-95"
            >
              <Check size={14} />
              {state === "exists" ? "Уже сохранён" : "Сохранён"}
            </Link>
          ) : (
            <button
              type="button"
              onClick={save}
              className="btn h-10 rounded-full bg-[#b06bff] px-4 text-[11.5px] font-black text-[#12061c] active:scale-95"
            >
              <ListPlus size={14} />
              Сохранить себе
            </button>
          )}
          <button
            type="button"
            onClick={() => void copy()}
            className="btn h-10 rounded-full border border-white/[0.1] bg-white/[0.04] px-4 text-[11.5px] font-semibold text-white/65 transition hover:border-white/[0.2] hover:text-white active:scale-95"
          >
            {state === "copied" ? <Check size={14} /> : <Link2 size={14} />}
            {state === "copied" ? "Скопировано" : "Ссылка"}
          </button>
        </div>
      </div>
    </div>
  );
}
