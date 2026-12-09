// input_hash narasi AI (docs/KEPUTUSAN.md K11): SHA-256 dari JSON payload
// kanonik (kunci terurut) + scope + ENGINE_VERSION + PROMPT_VERSION.
import { createHash } from "node:crypto";

import { ENGINE_VERSION, PROMPT_VERSION } from "@/lib/config/constants";

import type { AiScope } from "./payload";

/** JSON dengan kunci objek terurut pada semua tingkat. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries
      .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function computeInputHash(
  scope: AiScope,
  payload: unknown,
  versions: { engine: string; prompt: string } = {
    engine: ENGINE_VERSION,
    prompt: PROMPT_VERSION,
  },
): string {
  return createHash("sha256")
    .update(canonicalJson(payload))
    .update(scope)
    .update(versions.engine)
    .update(versions.prompt)
    .digest("hex");
}
