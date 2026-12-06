"use client";

import { useEffect, useRef } from "react";

/**
 * Records a launch of a community playlist once per game mount. Fire-and-forget:
 * a failed counter must never block the actual game.
 */
export function PlaylistPlayTracker({ playlistId }: { playlistId: string }) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;

    void fetch(`/api/community-playlists/${encodeURIComponent(playlistId)}/play`, {
      method: "POST",
    }).catch(() => {
      /* analytics is best-effort */
    });
  }, [playlistId]);

  return null;
}
