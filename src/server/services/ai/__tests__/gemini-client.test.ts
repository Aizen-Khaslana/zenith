// Tidak ada panggilan Gemini sungguhan: generateContent selalu tiruan.
import { describe, expect, test } from "bun:test";

import {
  AI_FALLBACK_MODEL_NAME,
  AI_MAX_CALLS_PER_REQUEST,
  AI_MAX_RETRY,
  AI_MAX_VALIDATION_RETRY,
  AI_MODEL_NAME,
  AI_RETRY_BACKOFF_MS,
  AI_RETRY_JITTER_MS,
  AI_TOTAL_BUDGET_MS,
  AI_THINKING_LEVEL,
  AI_TIMEOUT_MS,
} from "@/lib/config/constants";

import {
  createGeminiCaller,
  extractResponseText,
  type GenerateContentFn,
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
      timeoutMs: 20,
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
      budgetMs: AI_TIMEOUT_MS + 500,
      generate: async () => {
        calls += 1;
        clock.advance(AI_TIMEOUT_MS);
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
    const call = createGeminiCaller({
      budgetMs: 1_000,
      now: () => clock,
      generate: async () => {
        calls += 1;
        clock += 1_000;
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
      validate: (d) => ((d as { judul?: string }).judul ? [] : ["judul: kosong"]),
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
        // percobaan dibuat di bawah AI_TIMEOUT_MS.
        clock.advance(AI_TIMEOUT_MS / 2);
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
