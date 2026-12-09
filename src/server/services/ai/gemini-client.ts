// Pemanggil Gemini (docs/KEPUTUSAN.md K13, K28): timeout per percobaan, dua
// penghitung percobaan ulang yang terpisah (galat sementara: HTTP 503, 429,
// 5xx lain, galat jaringan, timeout; dan keluaran yang gagal validasi), jeda
// mundur eksponensial dengan jitter, model cadangan setelah HTTP 503 pertama,
// dan anggaran waktu total. Keluaran yang bukan JSON langsung gagal tanpa
// percobaan ulang.
// Pemanggilan SDK disuntikkan agar tes tidak pernah memanggil Gemini sungguhan.

import { GoogleGenAI, type Schema, type ThinkingLevel } from "@google/genai";

import {
  AI_FALLBACK_MODEL_NAME,
  AI_MAX_CALLS_PER_REQUEST,
  AI_MAX_OUTPUT_TOKENS,
  AI_MAX_RETRY,
  AI_MAX_VALIDATION_RETRY,
  AI_MODEL_NAME,
  AI_RETRY_BACKOFF_MS,
  AI_RETRY_JITTER_MS,
  AI_TEMPERATURE,
  AI_THINKING_LEVEL,
  AI_TIMEOUT_MS,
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
};

export type GeminiFailure =
  | "TIMEOUT"
  | "NETWORK"
  | "QUOTA"
  | "REQUEST_REJECTED"
  | "INVALID_RESPONSE"
  | "INVALID_OUTPUT"
  | "BUDGET_EXCEEDED";

/** `model` adalah model pada percobaan terakhir; `usedFallback` benar bila model cadangan dipakai. */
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
  timeoutMs?: number;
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

function classify(error: unknown): { failure: GeminiFailure; retry: boolean } {
  if (error instanceof AttemptTimeout)
    return { failure: "TIMEOUT", retry: true };
  const status = httpStatus(error);
  if (status !== undefined) {
    if (status === HTTP_TOO_MANY_REQUESTS)
      return { failure: "QUOTA", retry: true };
    if (status >= HTTP_SERVER_ERROR) return { failure: "NETWORK", retry: true };
    return { failure: "REQUEST_REJECTED", retry: false };
  }
  return { failure: "NETWORK", retry: true };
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
  const timeoutMs = opts.timeoutMs ?? AI_TIMEOUT_MS;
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

  return async (req) => {
    const start = now();
    const elapsed = () => now() - start;
    let attempts = 0;
    let transientRetries = 0;
    let validationRetries = 0;
    let model = primaryModel;
    let usedFallback = false;
    let last: { failure: GeminiFailure; detail: string } = {
      failure: "BUDGET_EXCEEDED",
      detail: "Anggaran waktu habis sebelum percobaan",
    };

    while (attempts < maxCalls) {
      const remaining = budgetMs - elapsed();
      if (remaining <= 0) {
        last = { failure: "BUDGET_EXCEEDED", detail: last.detail };
        break;
      }
      attempts += 1;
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
            Math.min(timeoutMs, remaining),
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
          return {
            ok: false,
            failure: "INVALID_RESPONSE",
            detail: `Respons tanpa teks (finishReason ${reason})`,
            model,
            usedFallback,
            attempts,
            latencyMs: elapsed(),
          };
        }
        let data: unknown;
        try {
          data = JSON.parse(text) as unknown;
        } catch (error) {
          return {
            ok: false,
            failure: "INVALID_RESPONSE",
            detail: `JSON tidak valid: ${describe(error)}`,
            model,
            usedFallback,
            attempts,
            latencyMs: elapsed(),
          };
        }
        const issues = req.validate?.(data) ?? [];
        if (issues.length === 0) {
          return {
            ok: true,
            data,
            model,
            usedFallback,
            attempts,
            latencyMs: elapsed(),
          };
        }
        req.onInvalid?.(issues, attempts);
        last = { failure: "INVALID_OUTPUT", detail: issues.join("; ") };
        if (validationRetries >= maxValidationRetry) break;
        validationRetries += 1;
      } catch (error) {
        const { failure, retry } = classify(error);
        last = { failure, detail: describe(error, redact) };
        opts.onAttemptError?.(last.detail, attempts, model);
        if (!retry || transientRetries >= maxTransientRetry) break;
        transientRetries += 1;
        if (
          httpStatus(error) === HTTP_UNAVAILABLE &&
          fallbackModel &&
          model !== fallbackModel
        ) {
          opts.onModelSwitch?.(model, fallbackModel, attempts);
          model = fallbackModel;
          usedFallback = true;
        }
        if (attempts < maxCalls) {
          const wait = Math.min(
            backoffMs * 2 ** (transientRetries - 1) +
              Math.floor(random() * jitterMs),
            budgetMs - elapsed(),
          );
          if (wait > 0) await sleep(wait);
        }
      } finally {
        clearTimeout(timer);
      }
    }

    return {
      ok: false,
      ...last,
      model,
      usedFallback,
      attempts,
      latencyMs: elapsed(),
    };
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
  });
}
