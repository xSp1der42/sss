"use client";

import { useEffect, useState } from "react";

import { formatNumber } from "@/lib/format";

function easeOutExpo(progress: number): number {
  return progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
}

export function useCountUp(target: number, active: boolean, duration = 1000): number {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!active) {
      setValue(0);
      return;
    }

    let frame = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * easeOutExpo(progress)));
      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, duration, target]);

  return value;
}

export function AnimatedNumber({
  target,
  active,
  className,
}: {
  target: number;
  active: boolean;
  className?: string;
}) {
  const value = useCountUp(target, active);
  return (
    <span className={className} aria-label={formatNumber(target)}>
      {formatNumber(value)}
    </span>
  );
}
