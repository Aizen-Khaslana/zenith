// Pemanggil Gemini (docs/KEPUTUSAN.md K13, K28, K33): timeout per percobaan,
// dua penghitung percobaan ulang yang terpisah (galat sementara: HTTP 503,
// 429, 5xx lain, galat jaringan, timeout; dan keluaran yang gagal validasi),
// jeda mundur eksponensial dengan jitter, model cadangan setelah HTTP 503
// pertama atau HTTP 429 kuota harian, dan anggaran waktu total yang dihitung
// dari awal permintaan. Keluaran yang bukan JSON langsung gagal tanpa
// percobaan ulang.
// Pemanggilan SDK disuntikkan agar tes tidak pernah memanggil Gemini sungguhan.

import { GoogleGenAI, type Schema, type ThinkingLevel } from "@google/genai";

import {
  AI_FALLBACK_MODEL_NAME,
  AI_MAX_CALLS_PER_REQUEST,
  AI_MAX_OUTPUT_TOKENS,
  AI_MAX_RETRY,
  AI_MAX_VALIDATION_RETRY,
  AI_MIN_ATTEMPT_MS,
  AI_MODEL_NAME,
  AI_RETRY_BACKOFF_MS,
  AI_RETRY_JITTER_MS,
  AI_TEMPERATURE,
  AI_THINKING_LEVEL,
  AI_TIMEOUT_CADANGAN_MS,
  AI_TIMEOUT_UTAMA_MS,
  AI_TOTAL_BUDGET_MS,
} from "@/lib/config/constants";

export type GeminiRequest = {
  systemInstruction: string;
  userMessage: string;
  responseSchema: Record<string, unknown>;
  /** Daftar pelanggaran keluaran, atau kosong bila lolos. */
  validate?: (data: unknown) => string[];
  /** Dipanggil untuk setiap keluaran yang gagal validasi. */
  onInvalid?: (issues: string[], attempt: number) => void;
  /**
   * Awal permintaan (jam `now` pemanggil). Anggaran total dihitung dari sini
   * (K33); bila kosong, dari awal pemanggilan Gemini.
   */
  startedAt?: number;
  /** Label log, misalnya scope. Tidak dikirim ke Gemini. */
  label?: string;
};

/** Hasil satu panggilan untuk log (K33). */
export type AttemptResult =
  | "berhasil"
  | "validasi"
  | "respons_tidak_valid"
  | "503"
  | "429_harian"
  | "429_menit"
  | "timeout"
  | "jaringan"
  | "ditolak";

export type AttemptLog = {
  label: string | null;
  model: string;
  attempt: number;
  durationMs: number;
  result: AttemptResult;
};

export type RequestLog = {
  label: string | null;
  totalMs: number;
  calls: number;
  result: "berhasil" | GeminiFailure;
  model: string;
  /** Alasan berhenti sebelum batas panggilan, bila ada. */
  stopReason: string | null;
};

export type GeminiFailure =
  | "TIMEOUT"
  | "NETWORK"
  | "QUOTA"
  | "REQUEST_REJECTED"
  | "INVALID_RESPONSE"
  | "INVALID_OUTPUT"
  | "BUDGET_EXCEEDED";

/**
 * `model` adalah model pada percobaan terakhir, yaitu model yang menghasilkan
 * keluaran bila berhasil; `usedFallback` benar bila model itu model cadangan
 * (K34: permintaan bisa kembali ke model utama setelah memakai cadangan).
 */
export type GeminiOutcome =
  | {
      ok: true;
      data: unknown;
      model: string;
      usedFallback: boolean;
      attempts: number;
      latencyMs: number;
    }
  | {
      ok: false;
      failure: GeminiFailure;
      detail: string;
      model: string;
      usedFallback: boolean;
      attempts: number;
      latencyMs: number;
    };

export type GeminiCaller = (req: GeminiRequest) => Promise<GeminiOutcome>;

/** Bagian respons yang dibaca. Elemen tanpa text (thoughtSignature) diabaikan. */
export type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
};

/** Bentuk minimal ai.models.generateContent yang dipakai. */
export type GenerateContentFn = (args: {
  model: string;
  contents: string;
  config: {
    systemInstruction: string;
    temperature: number;
    maxOutputTokens: number;
    responseMimeType: "application/json";
    responseSchema: Schema;
    thinkingConfig: { thinkingLevel: ThinkingLevel };
    abortSignal: AbortSignal;
  };
}) => Promise<GeminiResponse>;

export type GeminiCallerOptions = {
  generate: GenerateContentFn;
  model?: string;
  /** Model setelah HTTP 503 pertama; null mematikan model cadangan. */
  fallbackModel?: string | null;
  /** Batas waktu satu panggilan model utama (K34). */
  primaryTimeoutMs?: number;
  /** Batas waktu satu panggilan model cadangan (K34). */
  fallbackTimeoutMs?: number;
  /** Batas total panggilan per permintaan. */
  maxCalls?: number;
  /** Percobaan ulang galat sementara (503, 429, jaringan, timeout). */
  maxTransientRetry?: number;
  maxValidationRetry?: number;
  budgetMs?: number;
  backoffMs?: number;
  jitterMs?: number;
  /** Bilangan acak 0 sampai kurang dari 1 untuk jitter. */
  random?: () => number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  /** Teks rahasia yang dihapus dari pesan galat sebelum dicatat. */
  redact?: readonly string[];
  /** Dipanggil untuk setiap percobaan yang gagal, termasuk yang lalu diulang. */
  onAttemptError?: (detail: string, attempt: number, model: string) => void;
  /** Dipanggil saat beralih ke model cadangan. */
  onModelSwitch?: (from: string, to: string, attempt: number) => void;
  /** Percobaan baru tidak dimulai bila sisa anggaran kurang dari ini (K33). */
  minAttemptMs?: number;
  /** Log setiap panggilan, berhasil maupun gagal (K33). */
  onAttempt?: (log: AttemptLog) => void;
  /** Log ringkasan per permintaan (K33). */
  onRequestDone?: (log: RequestLog) => void;
};

/**
 * Teks jawaban dari semua parts kandidat pertama yang memiliki text, digabung
 * berurutan. Bagian tanpa text (misalnya hanya thoughtSignature) dan ringkasan
 * pikiran (thought: true) diabaikan; parts[0] tidak dianggap pasti jawaban.
 */
export function extractResponseText(response: GeminiResponse): string {
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((p) => typeof p.text === "string" && p.thought !== true)
    .map((p) => p.text)
    .join("")
    .trim();
}

class AttemptTimeout extends Error {
  constructor() {
    super("Batas waktu percobaan Gemini habis");
  }
}

const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_SERVER_ERROR = 500;
const HTTP_UNAVAILABLE = 503;

function httpStatus(error: unknown): number | undefined {
  if (error !== null && typeof error === "object" && "status" in error) {
    return typeof error.status === "number" ? error.status : undefined;
  }
  return undefined;
}

export type QuotaKind = "HARIAN" | "PER_MENIT" | "TIDAK_PASTI";

const QUOTA_FAILURE_TYPE = "type.googleapis.com/google.rpc.QuotaFailure";

/**
 * Jenis kuota dari pesan ApiError HTTP 429 (K33). SDK @google/genai menaruh
 * badan galat Google sebagai JSON di `message`. Pelanggaran QuotaFailure
 * dengan quotaId yang memuat "PerDay" berarti kuota harian; semua yang memuat
 * "PerMinute" berarti per menit. Bentuk lain dianggap tidak pasti dan
 * diperlakukan seperti per menit.
 */
export function classifyQuota(message: string): QuotaKind {
  let body: unknown;
  try {
    body = JSON.parse(message.slice(message.indexOf("{")));
  } catch {
    return "TIDAK_PASTI";
  }
  const details = (body as { error?: { details?: unknown } } | null)?.error
    ?.details;
  if (!Array.isArray(details)) return "TIDAK_PASTI";
  const ids: string[] = [];
  for (const d of details as unknown[]) {
    if (d === null || typeof d !== "object") continue;
    const detail = d as { "@type"?: unknown; violations?: unknown };
    if (detail["@type"] !== QUOTA_FAILURE_TYPE) continue;
    if (!Array.isArray(detail.violations)) continue;
    for (const v of detail.violations as unknown[]) {
      const id = (v as { quotaId?: unknown } | null)?.quotaId;
      if (typeof id === "string") ids.push(id);
    }
  }
  if (ids.some((id) => id.includes("PerDay"))) return "HARIAN";
  if (ids.length > 0 && ids.every((id) => id.includes("PerMinute")))
    return "PER_MENIT";
  return "TIDAK_PASTI";
}

function classify(error: unknown): {
  failure: GeminiFailure;
  retry: boolean;
  result: AttemptResult;
} {
  if (error instanceof AttemptTimeout)
    return { failure: "TIMEOUT", retry: true, result: "timeout" };
  const status = httpStatus(error);
  if (status !== undefined) {
    if (status === HTTP_TOO_MANY_REQUESTS) {
      const message = error instanceof Error ? error.message : "";
      return {
        failure: "QUOTA",
        retry: true,
        result:
          classifyQuota(message) === "HARIAN" ? "429_harian" : "429_menit",
      };
    }
    if (status === HTTP_UNAVAILABLE)
      return { failure: "NETWORK", retry: true, result: "503" };
    if (status >= HTTP_SERVER_ERROR)
      return { failure: "NETWORK", retry: true, result: "jaringan" };
    return { failure: "REQUEST_REJECTED", retry: false, result: "ditolak" };
  }
  return { failure: "NETWORK", retry: true, result: "jaringan" };
}

/** Status HTTP dan pesan Google untuk log server, tanpa kunci API. */
function describe(error: unknown, redact: readonly string[] = []): string {
  const status =
    error !== null && typeof error === "object" && "status" in error
      ? ` (HTTP ${String(error.status)})`
      : "";
  let text =
    error instanceof Error
      ? `${error.name}${status}: ${error.message}`
      : String(error);
  for (const secret of redact) {
    if (secret) text = text.split(secret).join("[disamarkan]");
  }
  return text;
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createGeminiCaller(opts: GeminiCallerOptions): GeminiCaller {
  const primaryModel = opts.model ?? AI_MODEL_NAME;
  const fallbackModel =
    opts.fallbackModel === undefined
      ? AI_FALLBACK_MODEL_NAME
      : opts.fallbackModel;
  const primaryTimeoutMs = opts.primaryTimeoutMs ?? AI_TIMEOUT_UTAMA_MS;
  const fallbackTimeoutMs = opts.fallbackTimeoutMs ?? AI_TIMEOUT_CADANGAN_MS;
  const maxCalls = opts.maxCalls ?? AI_MAX_CALLS_PER_REQUEST;
  const maxTransientRetry = opts.maxTransientRetry ?? AI_MAX_RETRY;
  const maxValidationRetry = opts.maxValidationRetry ?? AI_MAX_VALIDATION_RETRY;
  const budgetMs = opts.budgetMs ?? AI_TOTAL_BUDGET_MS;
  const backoffMs = opts.backoffMs ?? AI_RETRY_BACKOFF_MS;
  const jitterMs = opts.jitterMs ?? AI_RETRY_JITTER_MS;
  const random = opts.random ?? Math.random;
  const now = opts.now ?? (() => Date.now());
  const sleep = opts.sleep ?? defaultSleep;
  const redact = opts.redact ?? [];
  const minAttemptMs = opts.minAttemptMs ?? AI_MIN_ATTEMPT_MS;

  return async (req) => {
    // K33: anggaran dihitung dari awal permintaan, termasuk semua panggilan,
    // jeda mundur, dan jitter.
    const start = req.startedAt ?? now();
    const elapsed = () => now() - start;
    const label = req.label ?? null;
    let stopReason: string | null = null;
    const finish = (outcome: GeminiOutcome): GeminiOutcome => {
      opts.onRequestDone?.({
        label,
        totalMs: Math.round(outcome.latencyMs),
        calls: outcome.attempts,
        result: outcome.ok ? "berhasil" : outcome.failure,
        model: outcome.model,
        stopReason,
      });
      return outcome;
    };
    let attempts = 0;
    let transientRetries = 0;
    let validationRetries = 0;
    let model = primaryModel;
    // K34: penanda kuota harian habis per model, hanya untuk permintaan ini.
    // Model yang sudah habis tidak dipilih lagi.
    let primaryExhausted = false;
    let fallbackExhausted = false;
    const isFallback = (m: string) =>
      fallbackModel !== null && m === fallbackModel;
    const switchTo = (next: string) => {
      opts.onModelSwitch?.(model, next, attempts);
      model = next;
    };
    /** Jeda mundur sebelum percobaan berikutnya; false bila harus berhenti. */
    const backoff = async (): Promise<boolean> => {
      if (attempts >= maxCalls) return true;
      const wait =
        backoffMs * 2 ** (Math.max(transientRetries, 1) - 1) +
        Math.floor(random() * jitterMs);
      // K33: jangan menunggu bila sesudahnya anggaran tidak cukup untuk satu
      // percobaan lagi.
      if (budgetMs - elapsed() - wait < minAttemptMs) {
        stopReason = "sisa anggaran setelah jeda kurang dari batas minimum";
        last = { failure: "BUDGET_EXCEEDED", detail: last.detail };
        return false;
      }
      if (wait > 0) await sleep(wait);
      return true;
    };
    let last: { failure: GeminiFailure; detail: string } = {
      failure: "BUDGET_EXCEEDED",
      detail: "Anggaran waktu habis sebelum percobaan",
    };

    while (attempts < maxCalls) {
      const remaining = budgetMs - elapsed();
      if (remaining < minAttemptMs) {
        // K33: sisa anggaran terlalu sedikit untuk satu panggilan yang wajar.
        stopReason = "sisa anggaran kurang dari batas minimum percobaan";
        last = { failure: "BUDGET_EXCEEDED", detail: last.detail };
        break;
      }
      attempts += 1;
      const attemptStart = now();
      const logAttempt = (result: AttemptResult) =>
        opts.onAttempt?.({
          label,
          model,
          attempt: attempts,
          durationMs: Math.round(now() - attemptStart),
          result,
        });
      const controller = new AbortController();
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => {
              // Tolak lebih dulu agar race selesai sebagai TIMEOUT, bukan galat abort.
              reject(new AttemptTimeout());
              controller.abort();
            },
            // K34: timeout per model, dibatasi sisa anggaran.
            Math.min(
              isFallback(model) ? fallbackTimeoutMs : primaryTimeoutMs,
              remaining,
            ),
          );
        });
        const response = await Promise.race([
          opts.generate({
            model,
            contents: req.userMessage,
            config: {
              systemInstruction: req.systemInstruction,
              temperature: AI_TEMPERATURE,
              maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
              responseMimeType: "application/json",
              responseSchema: req.responseSchema,
              // Nilai huruf kecil diterima REST API; tipe SDK memakai enum.
              thinkingConfig: {
                thinkingLevel: AI_THINKING_LEVEL as ThinkingLevel,
              },
              abortSignal: controller.signal,
            },
          }),
          timeout,
        ]);
        const text = extractResponseText(response);
        if (!text) {
          const reason =
            response.candidates?.[0]?.finishReason ?? "tanpa kandidat";
          logAttempt("respons_tidak_valid");
          return finish({
            ok: false,
            failure: "INVALID_RESPONSE",
            detail: `Respons tanpa teks (finishReason ${reason})`,
            model,
            usedFallback: isFallback(model),
            attempts,
            latencyMs: elapsed(),
          });
        }
        let data: unknown;
        try {
          data = JSON.parse(text) as unknown;
        } catch {
          // Pesan galat JSON.parse dapat mengutip teks keluaran, jadi tidak
          // dicatat (K33: log tanpa teks mentah keluaran AI).
          logAttempt("respons_tidak_valid");
          return finish({
            ok: false,
            failure: "INVALID_RESPONSE",
            detail: "JSON tidak valid",
            model,
            usedFallback: isFallback(model),
            attempts,
            latencyMs: elapsed(),
          });
        }
        const issues = req.validate?.(data) ?? [];
        if (issues.length === 0) {
          logAttempt("berhasil");
          return finish({
            ok: true,
            data,
            model,
            usedFallback: isFallback(model),
            attempts,
            latencyMs: elapsed(),
          });
        }
        logAttempt("validasi");
        req.onInvalid?.(issues, attempts);
        last = { failure: "INVALID_OUTPUT", detail: issues.join("; ") };
        if (validationRetries >= maxValidationRetry) break;
        validationRetries += 1;
      } catch (error) {
        const { failure, retry, result } = classify(error);
        logAttempt(result);
        last = { failure, detail: describe(error, redact) };
        opts.onAttemptError?.(last.detail, attempts, model);
        if (!retry) break;
        if (result === "429_harian") {
          // K34: kuota harian habis menandai model itu, bukan percobaan ulang
          // model yang sama, jadi tidak dihitung AI_MAX_RETRY. Batas panggilan
          // dan anggaran tetap berlaku.
          if (isFallback(model)) {
            fallbackExhausted = true;
            if (primaryExhausted) {
              stopReason = "kedua_model_habis";
              break;
            }
            // Model utama hanya gagal sementara: kembali dengan jeda mundur.
            switchTo(primaryModel);
            if (!(await backoff())) break;
            continue;
          }
          primaryExhausted = true;
          if (fallbackModel === null) {
            stopReason = "kuota harian habis pada model terakhir";
            break;
          }
          if (fallbackExhausted) {
            stopReason = "kedua_model_habis";
            break;
          }
          // K33: model cadangan dicoba langsung tanpa jeda.
          switchTo(fallbackModel);
          continue;
        }
        if (transientRetries >= maxTransientRetry) break;
        transientRetries += 1;
        // K28 dan K34: 503 di model utama beralih ke cadangan, kecuali kuota
        // harian cadangan sudah habis.
        if (
          result === "503" &&
          fallbackModel !== null &&
          !isFallback(model) &&
          !fallbackExhausted
        ) {
          switchTo(fallbackModel);
        }
        if (!(await backoff())) break;
      } finally {
        clearTimeout(timer);
      }
    }

    return finish({
      ok: false,
      ...last,
      model,
      usedFallback: isFallback(model),
      attempts,
      latencyMs: elapsed(),
    });
  };
}

/** Pemanggil produksi. Hanya dibuat di server dengan GEMINI_API_KEY. */
export function createDefaultGeminiCaller(apiKey: string): GeminiCaller {
  const ai = new GoogleGenAI({ apiKey });
  return createGeminiCaller({
    generate: (args) => ai.models.generateContent(args),
    redact: [apiKey],
    onAttemptError: (detail, attempt, model) =>
      console.warn("[gemini] percobaan gagal", { attempt, model, detail }),
    onModelSwitch: (from, to, attempt) =>
      console.warn("[gemini] beralih ke model cadangan", { attempt, from, to }),
    // K33: hanya scope, model, nomor percobaan, durasi, dan hasil.
    onAttempt: (log) => console.info("[gemini] panggilan", log),
    onRequestDone: (log) => console.info("[gemini] permintaan selesai", log),
  });
}
