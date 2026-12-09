// Tidak ada panggilan Gemini sungguhan: generateContent selalu tiruan.
import { describe, expect, test } from "bun:test";

import {
  AI_FALLBACK_MODEL_NAME,
  AI_MAX_CALLS_PER_REQUEST,
  AI_MAX_RETRY,
  AI_MAX_VALIDATION_RETRY,
  AI_MIN_ATTEMPT_MS,
  AI_MODEL_NAME,
  AI_RETRY_BACKOFF_MS,
  AI_RETRY_JITTER_MS,
  AI_TOTAL_BUDGET_MS,
  AI_THINKING_LEVEL,
  AI_TIMEOUT_CADANGAN_MS,
  AI_TIMEOUT_UTAMA_MS,
} from "@/lib/config/constants";

import {
  classifyQuota,
  createGeminiCaller,
  extractResponseText,
  type AttemptLog,
  type GeminiCallerOptions,
  type GenerateContentFn,
  type RequestLog,
} from "../gemini-client";

/** Respons dengan satu part teks, bentuk candidates[0].content.parts. */
const reply = (text: string) => ({
  candidates: [{ content: { parts: [{ text }] } }],
});

const req = { systemInstruction: "s", userMessage: "u", responseSchema: {} };

function apiError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

function fakeClock() {
  let t = 0;
  return {
    now: () => t,
    sleep: async (ms: number) => {
      t += ms;
    },
    advance: (ms: number) => {
      t += ms;
    },
  };
}

describe("createGeminiCaller (K13)", () => {
  test("berhasil pada percobaan pertama dan meneruskan parameter", async () => {
    let seen: Parameters<GenerateContentFn>[0] | undefined;
    const call = createGeminiCaller({
      generate: async (args) => {
        seen = args;
        return reply('{"judul":"x"}');
      },
    });
    const out = await call(req);
    expect(out).toMatchObject({ ok: true, data: { judul: "x" }, attempts: 1 });
    expect(seen?.config.temperature).toBe(0.3);
    expect(seen?.config.responseMimeType).toBe("application/json");
    expect(seen?.config.abortSignal).toBeInstanceOf(AbortSignal);
    expect(seen?.model).toBe(AI_MODEL_NAME);
    expect(seen?.config.thinkingConfig.thinkingLevel as string).toBe(
      AI_THINKING_LEVEL,
    );
    expect(Object.keys(seen?.config.thinkingConfig ?? {})).not.toContain(
      "thinkingBudget",
    );
  });

  test("galat kuota dan jaringan dicoba ulang maksimal dua kali", async () => {
    const clock = fakeClock();
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        throw calls === 1 ? apiError(429) : new TypeError("fetch failed");
      },
      now: clock.now,
      sleep: clock.sleep,
    });
    const out = await call(req);
    expect(calls).toBe(1 + AI_MAX_RETRY);
    expect(out).toMatchObject({ ok: false, failure: "NETWORK", attempts: 3 });
  });

  test("percobaan ulang yang berhasil mengembalikan data", async () => {
    const clock = fakeClock();
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        if (calls < 3) throw apiError(503);
        return reply("{}");
      },
      now: clock.now,
      sleep: clock.sleep,
    });
    expect(await call(req)).toMatchObject({ ok: true, attempts: 3 });
  });

  test("timeout per percobaan lalu dicoba ulang", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      primaryTimeoutMs: 20,
      fallbackTimeoutMs: 20,
      backoffMs: 1,
      generate: (args) => {
        calls += 1;
        return new Promise((_, reject) => {
          args.config.abortSignal.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        });
      },
    });
    const out = await call(req);
    expect(calls).toBe(3);
    expect(out).toMatchObject({ ok: false, failure: "TIMEOUT", attempts: 3 });
  });

  test("anggaran total membatasi percobaan", async () => {
    const clock = fakeClock();
    let calls = 0;
    const call = createGeminiCaller({
      budgetMs: AI_TIMEOUT_UTAMA_MS + 500,
      generate: async () => {
        calls += 1;
        clock.advance(AI_TIMEOUT_UTAMA_MS);
        throw apiError(429);
      },
      now: clock.now,
      sleep: clock.sleep,
    });
    const out = await call(req);
    expect(calls).toBe(1);
    expect(out).toMatchObject({ ok: false, failure: "BUDGET_EXCEEDED" });
  });

  test("JSON tidak valid langsung gagal tanpa percobaan ulang", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        return reply("bukan json");
      },
    });
    expect(await call(req)).toMatchObject({
      ok: false,
      failure: "INVALID_RESPONSE",
    });
    expect(calls).toBe(1);
  });

  test("galat 4xx selain kuota tidak dicoba ulang", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        throw apiError(400);
      },
    });
    expect(await call(req)).toMatchObject({
      ok: false,
      failure: "REQUEST_REJECTED",
    });
    expect(calls).toBe(1);
  });

  test("teks digabung dari semua parts, thoughtSignature dan pikiran diabaikan", async () => {
    const call = createGeminiCaller({
      generate: async () => ({
        candidates: [
          {
            content: {
              parts: [
                { thoughtSignature: "sig-abc" } as { text?: string },
                { text: "ringkasan pikiran", thought: true },
                { text: '{"judul":' },
                { text: '"x"}' },
              ],
            },
          },
        ],
      }),
    });
    expect(await call(req)).toMatchObject({ ok: true, data: { judul: "x" } });
  });

  test("respons tanpa teks gagal tanpa percobaan ulang", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        return {
          candidates: [
            {
              content: {
                parts: [{ thoughtSignature: "sig" } as { text?: string }],
              },
              finishReason: "MAX_TOKENS",
            },
          ],
        };
      },
    });
    const out = await call(req);
    expect(out).toMatchObject({ ok: false, failure: "INVALID_RESPONSE" });
    expect(out.ok ? "" : out.detail).toContain("MAX_TOKENS");
    expect(calls).toBe(1);
    expect(extractResponseText({})).toBe("");
  });

  test("galat dicatat dengan status HTTP tanpa kunci API", async () => {
    const key = "KUNCI-RAHASIA-123";
    const call = createGeminiCaller({
      redact: [key],
      generate: async () => {
        throw apiError(400);
      },
    });
    const bocor = createGeminiCaller({
      redact: [key],
      generate: async () => {
        throw Object.assign(new Error(`bad request key=${key}`), {
          status: 403,
        });
      },
    });
    const seen: string[] = [];
    const retried = createGeminiCaller({
      redact: [key],
      sleep: async () => undefined,
      onAttemptError: (detail) => seen.push(detail),
      generate: async () => {
        if (seen.length === 0)
          throw Object.assign(new Error(`overloaded ${key}`), { status: 503 });
        return reply("{}");
      },
    });
    expect(await retried(req)).toMatchObject({ ok: true, attempts: 2 });
    expect(seen).toHaveLength(1);
    expect(seen[0]).toContain("HTTP 503");
    expect(seen[0]).not.toContain(key);
    const a = await call(req);
    const b = await bocor(req);
    expect(a.ok ? "" : a.detail).toContain("HTTP 400");
    expect(b.ok ? "" : b.detail).toContain("HTTP 403");
    expect(b.ok ? "" : b.detail).not.toContain(key);
  });

  test("keluaran gagal validasi diulang satu kali lalu lolos", async () => {
    let calls = 0;
    const invalid: number[] = [];
    const call = createGeminiCaller({
      sleep: async () => undefined,
      generate: async () => {
        calls += 1;
        return reply(calls === 1 ? '{"x":"buruk"}' : '{"x":"baik"}');
      },
    });
    const out = await call({
      ...req,
      validate: (d) =>
        (d as { x: string }).x === "baik"
          ? []
          : ["x: digit di luar placeholder"],
      onInvalid: (_, attempt) => invalid.push(attempt),
    });
    expect(out).toMatchObject({ ok: true, attempts: 2, data: { x: "baik" } });
    expect(invalid).toEqual([1]);
  });

  test("validasi gagal dua kali jatuh ke INVALID_OUTPUT tanpa panggilan ketiga", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        return reply("{}");
      },
    });
    const out = await call({ ...req, validate: () => ["judul: Required"] });
    expect(out).toMatchObject({
      ok: false,
      failure: "INVALID_OUTPUT",
      attempts: 2,
    });
    expect(out.ok ? "" : out.detail).toContain("judul");
    expect(calls).toBe(2);
  });

  test("percobaan ulang validasi tetap dalam batas total panggilan", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      sleep: async () => undefined,
      generate: async () => {
        calls += 1;
        if (calls <= AI_MAX_RETRY) throw apiError(503);
        return reply("{}");
      },
    });
    const out = await call({ ...req, validate: () => ["x: salah"] });
    expect(out).toMatchObject({ ok: false, failure: "INVALID_OUTPUT" });
    expect(calls).toBe(AI_MAX_CALLS_PER_REQUEST);
  });

  test("percobaan ulang validasi tidak menembus anggaran waktu", async () => {
    let clock = 0;
    let calls = 0;
    // K33: setelah panggilan pertama sisa anggaran di bawah batas minimum.
    const call = createGeminiCaller({
      budgetMs: AI_MIN_ATTEMPT_MS * 2,
      now: () => clock,
      generate: async () => {
        calls += 1;
        clock += AI_MIN_ATTEMPT_MS + 1;
        return reply("{}");
      },
    });
    const out = await call({ ...req, validate: () => ["x: salah"] });
    expect(out).toMatchObject({ ok: false });
    expect(calls).toBe(1);
  });
});

describe("penghitung terpisah, jeda mundur, dan model cadangan (K28)", () => {
  test("batas total panggilan = 1 + ulang galat sementara + ulang validasi", () => {
    expect(AI_MAX_CALLS_PER_REQUEST).toBe(
      1 + AI_MAX_RETRY + AI_MAX_VALIDATION_RETRY,
    );
  });

  test("dua kali 503 lalu dua keluaran tidak valid: kedua penghitung terpakai penuh", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      sleep: async () => undefined,
      generate: async () => {
        calls += 1;
        if (calls <= AI_MAX_RETRY) throw apiError(503);
        return reply("{}");
      },
    });
    const out = await call({ ...req, validate: () => ["x: salah"] });
    expect(out).toMatchObject({ ok: false, failure: "INVALID_OUTPUT" });
    expect(calls).toBe(AI_MAX_CALLS_PER_REQUEST);
  });

  test("keluaran tidak valid tidak memakan jatah ulang galat sementara", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      sleep: async () => undefined,
      generate: async () => {
        calls += 1;
        if (calls === 1) return reply("{}");
        if (calls <= 1 + AI_MAX_RETRY) throw apiError(429);
        return reply('{"judul":"x"}');
      },
    });
    const out = await call({
      ...req,
      validate: (d) =>
        (d as { judul?: string }).judul ? [] : ["judul: kosong"],
    });
    expect(out).toMatchObject({ ok: true, attempts: 2 + AI_MAX_RETRY });
  });

  test("galat sementara ketiga tidak diulang lagi", async () => {
    let calls = 0;
    const call = createGeminiCaller({
      sleep: async () => undefined,
      fallbackModel: null,
      generate: async () => {
        calls += 1;
        throw apiError(503);
      },
    });
    const out = await call(req);
    expect(calls).toBe(1 + AI_MAX_RETRY);
    expect(out).toMatchObject({ ok: false, failure: "NETWORK" });
  });

  test("jeda mundur eksponensial dengan jitter, mulai dari jeda awal", async () => {
    const waits: number[] = [];
    const call = createGeminiCaller({
      sleep: async (ms) => {
        waits.push(ms);
      },
      random: () => 0.5,
      generate: async () => {
        throw new TypeError("fetch failed");
      },
    });
    await call(req);
    const jitter = Math.floor(0.5 * AI_RETRY_JITTER_MS);
    expect(waits).toEqual([
      AI_RETRY_BACKOFF_MS + jitter,
      AI_RETRY_BACKOFF_MS * 2 + jitter,
    ]);
  });

  test("setelah 503 pertama percobaan berikutnya memakai model cadangan dengan konfigurasi sama", async () => {
    const seen: Parameters<GenerateContentFn>[0][] = [];
    const switches: string[] = [];
    const call = createGeminiCaller({
      sleep: async () => undefined,
      onModelSwitch: (from, to) => switches.push(`${from}>${to}`),
      generate: async (args) => {
        seen.push(args);
        if (seen.length === 1) throw apiError(503);
        return reply('{"judul":"x"}');
      },
    });
    const out = await call(req);
    expect(out).toMatchObject({
      ok: true,
      model: AI_FALLBACK_MODEL_NAME,
      usedFallback: true,
      attempts: 2,
    });
    expect(seen.map((a) => a.model)).toEqual([
      AI_MODEL_NAME,
      AI_FALLBACK_MODEL_NAME,
    ]);
    const withoutSignal = (c: Parameters<GenerateContentFn>[0]["config"]) =>
      Object.fromEntries(
        Object.entries(c).filter(([k]) => k !== "abortSignal"),
      );
    expect(withoutSignal(seen[1]!.config)).toEqual(
      withoutSignal(seen[0]!.config),
    );
    expect(switches).toEqual([`${AI_MODEL_NAME}>${AI_FALLBACK_MODEL_NAME}`]);
  });

  test("429 dan galat jaringan tidak memicu model cadangan", async () => {
    const models: string[] = [];
    let n = 0;
    const call = createGeminiCaller({
      sleep: async () => undefined,
      generate: async (args) => {
        models.push(args.model);
        n += 1;
        if (n === 1) throw apiError(429);
        if (n === 2) throw new TypeError("fetch failed");
        return reply('{"judul":"x"}');
      },
    });
    const out = await call(req);
    expect(out).toMatchObject({ ok: true, usedFallback: false });
    expect(models).toEqual([AI_MODEL_NAME, AI_MODEL_NAME, AI_MODEL_NAME]);
  });

  test("model cadangan tetap dipakai setelah beralih, tanpa melewati anggaran", async () => {
    const clock = fakeClock();
    const models: string[] = [];
    const call = createGeminiCaller({
      now: clock.now,
      sleep: clock.sleep,
      random: () => 0.99,
      generate: async (args) => {
        models.push(args.model);
        // Jam tiruan tidak menjalankan timer timeout, jadi durasi per
        // percobaan dibuat jauh di bawah AI_TIMEOUT_UTAMA_MS dan sisa anggaran.
        clock.advance(AI_TIMEOUT_UTAMA_MS / 4);
        throw apiError(503);
      },
    });
    const out = await call(req);
    expect(models.slice(1).every((m) => m === AI_FALLBACK_MODEL_NAME)).toBe(
      true,
    );
    expect(out.latencyMs).toBeLessThanOrEqual(AI_TOTAL_BUDGET_MS);
    expect(out).toMatchObject({ ok: false });
  });
});

/** Galat 429 berbentuk ApiError SDK: badan galat Google sebagai JSON di message. */
function quotaError(quotaId: string | null) {
  const details =
    quotaId === null
      ? []
      : [
          {
            "@type": "type.googleapis.com/google.rpc.QuotaFailure",
            violations: [{ quotaMetric: "m", quotaId }],
          },
          {
            "@type": "type.googleapis.com/google.rpc.RetryInfo",
            retryDelay: "20s",
          },
        ];
  const body = {
    error: {
      code: 429,
      message: "quota",
      status: "RESOURCE_EXHAUSTED",
      details,
    },
  };
  return Object.assign(new Error(JSON.stringify(body)), { status: 429 });
}

const DAILY = "GenerateRequestsPerDayPerProjectPerModel-FreeTier";
const PER_MINUTE = "GenerateRequestsPerMinutePerProjectPerModel-FreeTier";

describe("klasifikasi 429 (K33)", () => {
  test("quotaId PerDay berarti kuota harian", () => {
    expect(classifyQuota(quotaError(DAILY).message)).toBe("HARIAN");
  });

  test("semua quotaId PerMinute berarti per menit", () => {
    expect(classifyQuota(quotaError(PER_MINUTE).message)).toBe("PER_MENIT");
  });

  test("tanpa QuotaFailure atau bukan JSON berarti tidak pasti", () => {
    expect(classifyQuota(quotaError(null).message)).toBe("TIDAK_PASTI");
    expect(classifyQuota("HTTP 429")).toBe("TIDAK_PASTI");
    expect(classifyQuota('{"error":{"details":"x"}}')).toBe("TIDAK_PASTI");
  });
});

describe("anggaran dari awal permintaan dan minimum percobaan (K33)", () => {
  test("anggaran dihitung dari startedAt: sisa kurang dari minimum, tanpa panggilan", async () => {
    const clock = fakeClock();
    clock.advance(100_000);
    let calls = 0;
    const done: string[] = [];
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        return reply("{}");
      },
      budgetMs: 40_000,
      now: clock.now,
      sleep: clock.sleep,
      onRequestDone: (log) => done.push(String(log.stopReason)),
    });
    const out = await call({
      ...req,
      startedAt: clock.now() - (40_000 - AI_MIN_ATTEMPT_MS + 1),
    });
    expect(calls).toBe(0);
    expect(out).toMatchObject({ ok: false, failure: "BUDGET_EXCEEDED" });
    expect(done[0]).toContain("kurang dari batas minimum");
  });

  test("jeda mundur dan jitter ikut dihitung: tidak menunggu bila sisa sesudah jeda kurang dari minimum", async () => {
    const clock = fakeClock();
    const slept: number[] = [];
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        clock.advance(1_000);
        throw apiError(503);
      },
      budgetMs: AI_MIN_ATTEMPT_MS + 1_000 + AI_RETRY_BACKOFF_MS - 1,
      random: () => 0,
      now: clock.now,
      sleep: async (ms) => {
        slept.push(ms);
        await clock.sleep(ms);
      },
    });
    const out = await call(req);
    expect(calls).toBe(1);
    expect(slept).toEqual([]);
    expect(out).toMatchObject({ ok: false, failure: "BUDGET_EXCEEDED" });
  });

  test("batas waktu panggilan terakhir memakai sisa anggaran dan membatalkan panggilan", async () => {
    let signal: AbortSignal | undefined;
    const started = Date.now();
    const call = createGeminiCaller({
      primaryTimeoutMs: 5_000,
      budgetMs: 1_000,
      minAttemptMs: 100,
      generate: (args) => {
        signal = args.config.abortSignal;
        // Tidak pernah selesai: hanya timeout yang mengakhiri panggilan.
        return new Promise(() => undefined);
      },
    });
    const out = await call({ ...req, startedAt: started - 700 });
    const took = Date.now() - started;
    expect(out).toMatchObject({ ok: false, attempts: 1 });
    // Sisa anggaran sekitar 300 ms, jauh di bawah timeout 5 detik.
    expect(took).toBeLessThan(1_000);
    expect(signal?.aborted).toBe(true);
  });
});

describe("HTTP 429 dan model cadangan (K33)", () => {
  function run(errors: (Error | null)[]) {
    const clock = fakeClock();
    const models: string[] = [];
    const slept: number[] = [];
    const results: string[] = [];
    const call = createGeminiCaller({
      generate: async (args) => {
        models.push(args.model);
        const e = errors[models.length - 1];
        if (e) throw e;
        return reply("{}");
      },
      random: () => 0,
      now: clock.now,
      sleep: async (ms) => {
        slept.push(ms);
        await clock.sleep(ms);
      },
      onAttempt: (log) => results.push(log.result),
    });
    return { call, models, slept, results };
  }

  test("429 harian langsung beralih ke model cadangan tanpa jeda", async () => {
    const t = run([quotaError(DAILY)]);
    const out = await t.call(req);
    expect(out).toMatchObject({ ok: true, usedFallback: true });
    expect(t.models).toEqual([AI_MODEL_NAME, AI_FALLBACK_MODEL_NAME]);
    expect(t.slept).toEqual([]);
    expect(t.results).toEqual(["429_harian", "berhasil"]);
  });

  test("429 per menit tetap jeda mundur ke model yang sama", async () => {
    const t = run([quotaError(PER_MINUTE)]);
    await t.call(req);
    expect(t.models).toEqual([AI_MODEL_NAME, AI_MODEL_NAME]);
    expect(t.slept).toEqual([AI_RETRY_BACKOFF_MS]);
    expect(t.results[0]).toBe("429_menit");
  });

  test("429 tidak pasti diperlakukan seperti per menit", async () => {
    const t = run([quotaError(null)]);
    await t.call(req);
    expect(t.models).toEqual([AI_MODEL_NAME, AI_MODEL_NAME]);
    expect(t.slept).toEqual([AI_RETRY_BACKOFF_MS]);
  });

  test("model cadangan yang juga kena 429 harian langsung berhenti", async () => {
    const t = run([quotaError(DAILY), quotaError(DAILY), null]);
    const out = await t.call(req);
    expect(out).toMatchObject({ ok: false, failure: "QUOTA", attempts: 2 });
    expect(t.models).toEqual([AI_MODEL_NAME, AI_FALLBACK_MODEL_NAME]);
    expect(t.slept).toEqual([]);
  });

  test("503 tetap beralih setelah yang pertama", async () => {
    const t = run([apiError(503)]);
    await t.call(req);
    expect(t.models).toEqual([AI_MODEL_NAME, AI_FALLBACK_MODEL_NAME]);
    expect(t.results[0]).toBe("503");
  });
});

describe("log per panggilan dan ringkasan (K33)", () => {
  test("setiap panggilan tercatat dengan label, model, nomor, durasi, dan hasil", async () => {
    const clock = fakeClock();
    const attempts: AttemptLog[] = [];
    const done: RequestLog[] = [];
    let calls = 0;
    const call = createGeminiCaller({
      generate: async () => {
        calls += 1;
        clock.advance(1_500);
        if (calls === 1) throw new TypeError("fetch failed");
        return reply("{}");
      },
      random: () => 0,
      now: clock.now,
      sleep: clock.sleep,
      onAttempt: (log) => attempts.push(log),
      onRequestDone: (log) => done.push(log),
    });
    await call({ ...req, label: "ANALISIS" });
    expect(attempts).toEqual([
      {
        label: "ANALISIS",
        model: AI_MODEL_NAME,
        attempt: 1,
        durationMs: 1_500,
        result: "jaringan",
      },
      {
        label: "ANALISIS",
        model: AI_MODEL_NAME,
        attempt: 2,
        durationMs: 1_500,
        result: "berhasil",
      },
    ]);
    expect(done).toEqual([
      {
        label: "ANALISIS",
        totalMs: 1_500 + AI_RETRY_BACKOFF_MS + 1_500,
        calls: 2,
        result: "berhasil",
        model: AI_MODEL_NAME,
        stopReason: null,
      },
    ]);
  });

  test("JSON tidak valid tidak mengutip teks keluaran", async () => {
    const call = createGeminiCaller({
      generate: async () => reply("bukan json Kopi Rahasia Zeta"),
    });
    const out = await call(req);
    expect(out).toMatchObject({ ok: false, detail: "JSON tidak valid" });
  });
});

describe("pemilihan model dengan penanda habis (K34)", () => {
  type Step = Error | "ok";
  function run(steps: Step[], extra: Partial<GeminiCallerOptions> = {}) {
    const clock = fakeClock();
    const models: string[] = [];
    const slept: number[] = [];
    const attempts: AttemptLog[] = [];
    const done: RequestLog[] = [];
    const call = createGeminiCaller({
      generate: async (args) => {
        models.push(args.model);
        const step = steps[models.length - 1] ?? "ok";
        if (step !== "ok") throw step;
        return reply('{"judul":"Teks keluaran rahasia"}');
      },
      random: () => 0,
      now: clock.now,
      sleep: async (ms) => {
        slept.push(ms);
        await clock.sleep(ms);
      },
      onAttempt: (log) => attempts.push(log),
      onRequestDone: (log) => done.push(log),
      ...extra,
    });
    return { call, models, slept, attempts, done, clock };
  }
  const U = AI_MODEL_NAME;
  const C = AI_FALLBACK_MODEL_NAME;
  const daily = () => quotaError(DAILY);

  test("1. utama 503, cadangan 429 harian, utama berhasil: keluaran dari utama", async () => {
    const t = run([apiError(503), daily(), "ok"]);
    const out = await t.call(req);
    expect(out).toMatchObject({ ok: true, model: U, usedFallback: false });
    expect(t.models).toEqual([U, C, U]);
    // Kembali ke utama didahului jeda mundur.
    expect(t.slept).toEqual([AI_RETRY_BACKOFF_MS, AI_RETRY_BACKOFF_MS]);
  });

  test("2. utama 503, cadangan 429 harian, utama 503, utama berhasil", async () => {
    const t = run([apiError(503), daily(), apiError(503), "ok"]);
    const out = await t.call(req);
    expect(out).toMatchObject({ ok: true, model: U, attempts: 4 });
    expect(t.models).toEqual([U, C, U, U]);
  });

  test("3. utama 503, cadangan 429 harian, utama 503, utama 503: berhenti di batas panggilan", async () => {
    const t = run([apiError(503), daily(), apiError(503), apiError(503)]);
    const out = await t.call(req);
    expect(out).toMatchObject({
      ok: false,
      attempts: AI_MAX_CALLS_PER_REQUEST,
    });
    expect(t.models).toEqual([U, C, U, U]);
  });

  test("4. utama dan cadangan 429 harian: berhenti setelah 2 panggilan", async () => {
    const t = run([daily(), daily(), "ok"]);
    const out = await t.call(req);
    expect(out).toMatchObject({ ok: false, failure: "QUOTA", attempts: 2 });
    expect(t.models).toEqual([U, C]);
    expect(t.done[0]?.stopReason).toBe("kedua_model_habis");
  });

  test("5. utama 429 harian, cadangan berhasil", async () => {
    const t = run([daily(), "ok"]);
    const out = await t.call(req);
    expect(out).toMatchObject({ ok: true, model: C, usedFallback: true });
    expect(t.slept).toEqual([]);
  });

  test.each([
    ["per menit", PER_MINUTE],
    ["tidak pasti", null],
  ])("6. cadangan 429 %s: tetap jeda di cadangan", async (_, quotaId) => {
    const t = run([apiError(503), quotaError(quotaId), "ok"]);
    await t.call(req);
    expect(t.models).toEqual([U, C, C]);
    expect(t.slept).toEqual([AI_RETRY_BACKOFF_MS, AI_RETRY_BACKOFF_MS * 2]);
  });

  test("7. model yang habis tidak dipilih lagi", async () => {
    // Utama habis: 503 di cadangan tetap di cadangan.
    const a = run([daily(), apiError(503), "ok"]);
    await a.call(req);
    expect(a.models).toEqual([U, C, C]);
    // Cadangan habis: 503 di utama tetap di utama dengan jeda.
    const b = run([apiError(503), daily(), apiError(503), "ok"]);
    await b.call(req);
    expect(b.models.slice(2)).toEqual([U, U]);
  });

  test("8. anggaran dan batas minimum tetap menghentikan, termasuk jeda kembali ke utama", async () => {
    const t = run([apiError(503), daily(), "ok"], {
      // Sisa sesudah panggilan kedua cukup untuk jeda, tetapi tidak untuk
      // jeda ditambah batas minimum.
      budgetMs:
        AI_RETRY_BACKOFF_MS + AI_MIN_ATTEMPT_MS + AI_RETRY_BACKOFF_MS - 1,
    });
    const out = await t.call(req);
    expect(out).toMatchObject({ ok: false, failure: "BUDGET_EXCEEDED" });
    expect(t.models).toEqual([U, C]);
    expect(t.done[0]?.stopReason).toContain("batas minimum");
  });

  test("9. log tanpa teks keluaran atau kunci, dengan alasan berhenti baru", async () => {
    const key = "KUNCI-RAHASIA-123";
    const t = run([daily(), daily()], { redact: [key] });
    await t.call(req);
    const text = JSON.stringify([t.attempts, t.done]);
    expect(t.attempts.map((a) => a.result)).toEqual([
      "429_harian",
      "429_harian",
    ]);
    expect(t.done[0]?.stopReason).toBe("kedua_model_habis");
    expect(text).not.toContain(key);
    expect(text).not.toContain("Teks keluaran rahasia");
  });
});

describe("timeout per model (K34)", () => {
  function hanging(timeouts: number[]) {
    return (args: { config: { abortSignal: AbortSignal } }) => {
      const signal = args.config.abortSignal;
      const started = Date.now();
      return new Promise<never>(() => {
        signal.addEventListener("abort", () =>
          timeouts.push(Date.now() - started),
        );
      });
    };
  }

  test("nilai bawaan: utama 12 detik, cadangan 25 detik", () => {
    expect(AI_TIMEOUT_UTAMA_MS).toBe(12_000);
    expect(AI_TIMEOUT_CADANGAN_MS).toBe(25_000);
  });

  test("utama dan cadangan memakai timeout masing-masing dan dibatalkan", async () => {
    const aborted: number[] = [];
    const models: string[] = [];
    const generate = hanging(aborted);
    let n = 0;
    const call = createGeminiCaller({
      primaryTimeoutMs: 30,
      fallbackTimeoutMs: 120,
      backoffMs: 1,
      jitterMs: 0,
      minAttemptMs: 1,
      generate: (args) => {
        models.push(args.model);
        n += 1;
        // Panggilan pertama 503 agar beralih ke cadangan.
        if (n === 1) return Promise.reject(apiError(503));
        return generate(args);
      },
    });
    const out = await call(req);
    expect(out).toMatchObject({ ok: false, failure: "TIMEOUT" });
    expect(models[1]).toBe(AI_FALLBACK_MODEL_NAME);
    // Timeout cadangan jauh lebih panjang daripada utama.
    expect(aborted[0]!).toBeGreaterThanOrEqual(100);
  });

  test("timeout utama dibatasi sisa anggaran", async () => {
    const aborted: number[] = [];
    const started = Date.now();
    const call = createGeminiCaller({
      primaryTimeoutMs: 5_000,
      budgetMs: 1_000,
      minAttemptMs: 100,
      generate: hanging(aborted),
    });
    await call({ ...req, startedAt: started - 800 });
    expect(aborted).toHaveLength(1);
    expect(aborted[0]!).toBeLessThan(1_000);
  });
});
