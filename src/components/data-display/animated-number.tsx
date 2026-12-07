"use client";

import { useEffect, useState } from "react";

import { formatRupiah } from "@/lib/format/rupiah";
import { cn } from "@/lib/utils";

type AnimatedRupiahProps = {
  value: number;
  className?: string;
  durationMs?: number;
};

/** Angka Rupiah dengan animasi hitung naik halus (menghormati reduced-motion). */
export function AnimatedRupiah({
  value,
  className,
  durationMs = 550,
}: AnimatedRupiahProps) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(value);
      return;
    }

    let frameId = 0;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  return (
    <span className={cn("tabular-nums", className)}>
      {formatRupiah(display)}
    </span>
  );
}
