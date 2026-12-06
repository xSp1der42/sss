"use client";

import { useEffect, useState } from "react";

const pad = (value: number) => value.toString().padStart(2, "0");

function remaining(): number {
  const now = new Date();
  const end = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0,
  );
  return Math.max(0, end - now.getTime());
}

export function DailyCountdown() {
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    setLeft(remaining());
    const timer = window.setInterval(() => setLeft(remaining()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const totalSeconds = left === null ? 0 : Math.floor(left / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return (
    <span className="font-mono text-[15px] font-semibold tabular-nums text-spotify">
      {left === null
        ? "--:--:--"
        : `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`}
    </span>
  );
}
