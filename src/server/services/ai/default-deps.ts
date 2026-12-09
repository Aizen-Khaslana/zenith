// Dependensi produksi layanan narasi: pemanggil Gemini dari GEMINI_API_KEY
// (dibuat sekali) dan jam sistem. Hanya diimpor router, tidak oleh tes.
import "server-only";

import { env } from "@/env";
import { AI_SCOPES } from "@/lib/ai/payload";
import { GEMINI_RESPONSE_SCHEMAS } from "@/lib/ai/schema";

import type { NarrativeDeps } from "../narrative-service";
import { createDefaultGeminiCaller, type GeminiCaller } from "./gemini-client";

let caller: GeminiCaller | null | undefined;

function geminiCaller(): GeminiCaller | null {
  if (caller === undefined) {
    caller = env.GEMINI_API_KEY
      ? createDefaultGeminiCaller(env.GEMINI_API_KEY)
      : null;
  }
  return caller;
}

/** Scope permintaan dari skema respons yang dipakai layanan, untuk log. */
function scopeOf(schema: Record<string, unknown>): string | null {
  return AI_SCOPES.find((s) => GEMINI_RESPONSE_SCHEMAS[s] === schema) ?? null;
}

/**
 * Dipanggil router di awal setiap prosedur. Jam saat ini menjadi awal
 * anggaran total Gemini (K33), sehingga waktu baca database sebelum panggilan
 * ikut dihitung.
 */
export function narrativeDeps(): NarrativeDeps {
  const requestStart = Date.now();
  const base = geminiCaller();
  const gemini: GeminiCaller | null = base
    ? (req) =>
        base({
          ...req,
          startedAt: req.startedAt ?? requestStart,
          label: req.label ?? scopeOf(req.responseSchema) ?? undefined,
        })
    : null;
  return { gemini, now: () => new Date() };
}
