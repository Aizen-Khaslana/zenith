// Dependensi produksi layanan narasi: pemanggil Gemini dari GEMINI_API_KEY
// (dibuat sekali) dan jam sistem. Hanya diimpor router, tidak oleh tes.
import "server-only";

import { env } from "@/env";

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

export function narrativeDeps(): NarrativeDeps {
  return { gemini: geminiCaller(), now: () => new Date() };
}
