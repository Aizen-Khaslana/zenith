"use client";

import { cn } from "@/lib/utils";
import type { NarrativeView } from "@/server/services/narrative-service";

/**
 * Lencana asal narasi (K10). Fungsinya memberi tahu apakah teks ditulis Gemini
 * atau dibuat aturan tetap, sehingga tetap ada walau tanpa ikon.
 */
export function NarrativeSourceBadge({
  source,
  className,
}: {
  source: NarrativeView["source"];
  className?: string;
}) {
  const ai = source === "GEMINI";
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center rounded-md px-2 text-xs font-medium",
        ai
          ? "bg-card text-brand-accent-strong ring-brand-accent-strong/25 ring-1"
          : "bg-muted text-muted-foreground",
        className,
      )}
    >
      {ai ? "Dibuat AI" : "Saran otomatis"}
    </span>
  );
}

/** Pesan keadaan fallback, sama di ketiga scope dan tanpa nama layanan (KD-12). */
export const NARRATIVE_FALLBACK_TEXT =
  "Ringkasan AI belum tersedia, saran otomatis ditampilkan.";

/** Teks status di bawah narasi untuk keadaan selain berhasil. */
export function narrativeStatusText(
  view: Pick<NarrativeView, "status" | "lastFailed">,
  opts: { failedRequest: boolean },
): string | null {
  if (opts.failedRequest) return NARRATIVE_FALLBACK_TEXT;
  switch (view.status) {
    case "COOLDOWN":
    case "UNAVAILABLE":
      return NARRATIVE_FALLBACK_TEXT;
    case "READY":
      return view.lastFailed
        ? "Percobaan sebelumnya gagal. Anda bisa mencoba lagi."
        : null;
    default:
      return null;
  }
}
