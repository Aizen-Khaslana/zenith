// Layanan narasi dengan database libSQL berkas sementara dan Gemini tiruan.
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { eq, getTableColumns } from "drizzle-orm";

import { AI_OUTPUT_LIMITS } from "@/lib/config/constants";
import { betterAuthSchema, users } from "@/server/db/auth-schema";
import { insertDirectory, insertUser } from "@/server/db/__tests__/fixtures";
import { createTestDb, type TestDb } from "@/server/db/__tests__/helpers";
import { aiFeedbacks } from "@/server/db/schema";

import {
  createGeminiCaller,
  type GeminiCaller,
  type GeminiOutcome,
} from "../ai/gemini-client";
import { saveDatasetForUser } from "../dataset-service";
import {
  generateNarrative,
  getNarrative,
  readAiConsent,
  writeAiConsent,
  type NarrativeDeps,
} from "../narrative-service";

let t: TestDb;
beforeEach(async () => {
  t = await createTestDb();
});
afterEach(async () => {
  await t.cleanup();
});

const payload = {
  file_name: "data.csv",
  file_type: "CSV",
  opening_balance: 100_000,
  transactions: [
    {
      date: "2026-11-01",
      label: "Kiriman",
      amount: 1_500_000,
      type: "PEMASUKAN",
      expense_tier: null,
      income_source: "INTERNAL",
    },
    {
      date: "2026-11-02",
      label: "Kos Rahasia",
      amount: 600_000,
      type: "PENGELUARAN",
      expense_tier: "PRIMER",
    },
    {
      date: "2026-11-05",
      label: "Kopi Rahasia",
      amount: 45_000,
      type: "PENGELUARAN",
      expense_tier: "TERSIER",
    },
    {
      date: "2026-11-09",
      label: "Makan",
      amount: 80_000,
      type: "PENGELUARAN",
      expense_tier: "PRIMER",
    },
    {
      date: "2026-11-14",
      label: "Kopi Rahasia",
      amount: 50_000,
      type: "PENGELUARAN",
      expense_tier: "TERSIER",
    },
  ],
};

const GOOD = {
  DASHBOARD: {
    judul: "Belanja harian mulai menggerus saldo.",
    poin: [
      { ikon: "UANG", teks: "Pos {pos_1} paling banyak menyerap uang." },
      { ikon: "TREN", teks: "Pengeluaran harian cenderung {arah_tren}." },
    ],
    saran: "Tahan belanja harian di bawah {batas_aman_harian}.",
  },
  ANALISIS: {
    ringkasan: "Belanja Primer paling berat dibanding kategori lain.",
    temuan: [
      {
        judul: "Primer di atas Tersier",
        detail: "Kebutuhan pokok lebih besar.",
      },
      {
        judul: "Sekunder paling ringan",
        detail: "Belanja Sekunder paling kecil.",
      },
    ],
    rekomendasi: [
      {
        aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
      },
      { aksi: "Tunda belanja Sekunder sampai bulan depan." },
    ],
  },
  RUNWAY: {
    ringkasan: "Saldo {saldo_sekarang} perlu dijaga sampai akhir bulan.",
    langkah: [
      { aksi: "Kurangi belanja harian sebesar {kelebihan_per_hari}." },
      { aksi: "Catat setiap belanja Tersier sebelum membayar." },
    ],
  },
};

function mockGemini(responder: (n: number) => GeminiOutcome) {
  const calls: { userMessage: string }[] = [];
  const gemini: GeminiCaller = async (req) => {
    calls.push({ userMessage: req.userMessage });
    return responder(calls.length);
  };
  return { gemini, calls };
}

const ok = (data: unknown): GeminiOutcome => ({
  ok: true,
  data,
  model: "tiruan",
  usedFallback: false,
  attempts: 1,
  latencyMs: 5,
});
const fail: GeminiOutcome = {
  ok: false,
  failure: "QUOTA",
  detail: "429",
  model: "tiruan",
  usedFallback: false,
  attempts: 3,
  latencyMs: 5,
};

const START = new Date("2026-12-09T03:00:00Z");

async function setup(consent: "GRANTED" | "DECLINED" | null = "GRANTED") {
  const user = await insertUser(t.db, "a");
  const dir = await insertDirectory(t.db, user, "Direktori Rahasia");
  await saveDatasetForUser(
    t.db,
    user,
    { directoryId: dir, payload },
    "2026-12-08",
  );
  if (consent) await writeAiConsent(t.db, user, consent, START);
  return { user, dir };
}

function deps(
  gemini: GeminiCaller | null,
  clock = { at: START },
): NarrativeDeps {
  return { gemini, now: () => clock.at, log: () => undefined };
}

async function rows() {
  return t.db.select().from(aiFeedbacks);
}

describe("persetujuan AI (K10, K12)", () => {
  test("tanpa persetujuan tidak memanggil Gemini dan tidak menyimpan baris", async () => {
    for (const consent of [null, "DECLINED"] as const) {
      await t.cleanup();
      t = await createTestDb();
      const { user, dir } = await setup(consent);
      const m = mockGemini(() => ok(GOOD.DASHBOARD));
      const v = await generateNarrative(
        t.db,
        user,
        dir,
        "DASHBOARD",
        deps(m.gemini),
      );
      expect(v).toMatchObject({
        source: "TEMPLATE",
        status: "NEEDS_CONSENT",
        consent,
      });
      expect(m.calls.length).toBe(0);
      expect(await rows()).toEqual([]);
    }
  });

  test("persetujuan tersimpan di users", async () => {
    const { user } = await setup(null);
    expect(await readAiConsent(t.db, user)).toEqual({
      consent: null,
      available: true,
    });
    await writeAiConsent(t.db, user, "GRANTED", START);
    const row = await t.db.select().from(users).where(eq(users.id, user)).get();
    expect(row?.aiConsent).toBe("GRANTED");
    expect(row?.aiConsentAt?.getTime()).toBe(START.getTime());
  });
});

describe("terkunci sampai data berubah (K11)", () => {
  test("hash sama tidak memanggil Gemini lagi", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.ANALISIS));
    const first = await generateNarrative(
      t.db,
      user,
      dir,
      "ANALISIS",
      deps(m.gemini),
    );
    expect(first).toMatchObject({ source: "GEMINI", status: "DONE" });
    expect(first.content.ringkasan).toBe(
      "Belanja Primer paling berat dibanding kategori lain.",
    );
    const second = await generateNarrative(
      t.db,
      user,
      dir,
      "ANALISIS",
      deps(m.gemini),
    );
    expect(second).toMatchObject({ source: "GEMINI", status: "DONE" });
    expect(m.calls.length).toBe(1);
    const get = await getNarrative(t.db, user, dir, "ANALISIS", deps(m.gemini));
    expect(get.status).toBe("DONE");
    const [row] = await rows();
    expect(row).toMatchObject({
      source: "GEMINI",
      scope: "ANALISIS",
      fallbackReason: null,
    });
    expect(row!.inputHash).toMatch(/^[0-9a-f]{64}$/);
    // Nama pos tidak disimpan maupun dikirim.
    expect(row!.narrative).not.toContain("Kos Rahasia");
    expect(m.calls[0]!.userMessage).not.toContain("Rahasia");
  });

  test("hash berbeda memanggil Gemini dan hasil lama tidak ditampilkan", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.RUNWAY));
    await generateNarrative(t.db, user, dir, "RUNWAY", deps(m.gemini));
    await t.db
      .update(aiFeedbacks)
      .set({ inputHash: "hash-lama" })
      .where(eq(aiFeedbacks.scope, "RUNWAY"));
    const read = await getNarrative(t.db, user, dir, "RUNWAY", deps(m.gemini));
    expect(read).toMatchObject({ source: "TEMPLATE", status: "READY" });
    const again = await generateNarrative(
      t.db,
      user,
      dir,
      "RUNWAY",
      deps(m.gemini),
    );
    expect(again.status).toBe("DONE");
    expect(m.calls.length).toBe(2);
    expect((await rows()).length).toBe(1);
  });

  test("simpan ulang dataset menghapus narasi lewat CASCADE", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.DASHBOARD));
    await generateNarrative(t.db, user, dir, "DASHBOARD", deps(m.gemini));
    expect((await rows()).length).toBe(1);
    await saveDatasetForUser(
      t.db,
      user,
      { directoryId: dir, payload },
      "2026-12-08",
    );
    expect(await rows()).toEqual([]);
  });

  test("penjelasan risiko RUNWAY dari server, sama untuk Gemini dan template (K28)", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.RUNWAY));
    const before = await getNarrative(
      t.db,
      user,
      dir,
      "RUNWAY",
      deps(m.gemini),
    );
    const after = await generateNarrative(
      t.db,
      user,
      dir,
      "RUNWAY",
      deps(m.gemini),
    );
    expect(before.source).toBe("TEMPLATE");
    expect(after.source).toBe("GEMINI");
    expect(after.riskExplanation).toBeString();
    expect(after.riskExplanation).toBe(before.riskExplanation);
    expect(after.content).not.toHaveProperty("penjelasan_risiko");
    const dash = await getNarrative(
      t.db,
      user,
      dir,
      "DASHBOARD",
      deps(m.gemini),
    );
    expect(dash.riskExplanation).toBeNull();
  });

  test("get tidak pernah memanggil Gemini", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.DASHBOARD));
    const v = await getNarrative(t.db, user, dir, "DASHBOARD", deps(m.gemini));
    expect(v).toMatchObject({ source: "TEMPLATE", status: "READY" });
    expect(m.calls.length).toBe(0);
  });
});

describe("gagal dan jeda (K12)", () => {
  test("kegagalan dicatat TEMPLATE + API_ERROR, jeda 60 detik untuk RUNWAY", async () => {
    const { user, dir } = await setup();
    const clock = { at: START };
    const m = mockGemini((n) => (n === 1 ? fail : ok(GOOD.RUNWAY)));
    const failed = await generateNarrative(
      t.db,
      user,
      dir,
      "RUNWAY",
      deps(m.gemini, clock),
    );
    expect(failed).toMatchObject({
      source: "TEMPLATE",
      status: "COOLDOWN",
      lastFailed: true,
    });
    expect(failed.retryAt).toBe(START.getTime() + 60_000);
    const [row] = await rows();
    expect(row).toMatchObject({
      source: "TEMPLATE",
      fallbackReason: "API_ERROR",
      attemptCount: 3,
    });

    clock.at = new Date(START.getTime() + 59_000);
    const during = await generateNarrative(
      t.db,
      user,
      dir,
      "RUNWAY",
      deps(m.gemini, clock),
    );
    expect(during.status).toBe("COOLDOWN");
    expect(m.calls.length).toBe(1);

    clock.at = new Date(START.getTime() + 60_000);
    const after = await generateNarrative(
      t.db,
      user,
      dir,
      "RUNWAY",
      deps(m.gemini, clock),
    );
    expect(after).toMatchObject({ source: "GEMINI", status: "DONE" });
    expect(m.calls.length).toBe(2);
    expect((await rows())[0]).toMatchObject({
      source: "GEMINI",
      fallbackReason: null,
    });
  });

  test("jeda DASHBOARD 5 menit", async () => {
    const { user, dir } = await setup();
    const clock = { at: START };
    const m = mockGemini(() => fail);
    await generateNarrative(
      t.db,
      user,
      dir,
      "DASHBOARD",
      deps(m.gemini, clock),
    );
    clock.at = new Date(START.getTime() + 299_000);
    await generateNarrative(
      t.db,
      user,
      dir,
      "DASHBOARD",
      deps(m.gemini, clock),
    );
    expect(m.calls.length).toBe(1);
    clock.at = new Date(START.getTime() + 300_000);
    await generateNarrative(
      t.db,
      user,
      dir,
      "DASHBOARD",
      deps(m.gemini, clock),
    );
    expect(m.calls.length).toBe(2);
  });

  test("keluaran tidak valid jatuh ke template", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() =>
      ok({ ...GOOD.DASHBOARD, saran: "Hemat Rp10.000 per hari." }),
    );
    const v = await generateNarrative(
      t.db,
      user,
      dir,
      "DASHBOARD",
      deps(m.gemini),
    );
    expect(v).toMatchObject({ source: "TEMPLATE", status: "COOLDOWN" });
    expect(m.calls.length).toBe(1);
    expect((await rows())[0]).toMatchObject({
      source: "TEMPLATE",
      fallbackReason: "API_ERROR",
    });
  });

  test("keluaran tidak valid diulang satu kali lewat pemanggil asli dan dicatat di log", async () => {
    const { user, dir } = await setup();
    const bad = { ...GOOD.DASHBOARD, saran: "Hemat Rp10.000 per hari." };
    let calls = 0;
    const gemini = createGeminiCaller({
      sleep: async () => undefined,
      generate: async () => {
        calls += 1;
        const data = calls === 1 ? bad : GOOD.DASHBOARD;
        return {
          candidates: [
            { content: { parts: [{ text: JSON.stringify(data) }] } },
          ],
        };
      },
    });
    const logs: { message: string; meta: unknown }[] = [];
    const v = await generateNarrative(t.db, user, dir, "DASHBOARD", {
      gemini,
      now: () => START,
      log: (message, meta) => logs.push({ message, meta }),
    });
    expect(v).toMatchObject({ source: "GEMINI" });
    expect(calls).toBe(2);
    expect((await rows())[0]).toMatchObject({
      source: "GEMINI",
      attemptCount: 2,
    });
    const invalid = logs.filter((l) =>
      l.message.includes("tidak lolos validasi"),
    );
    expect(invalid).toHaveLength(1);
    const meta = JSON.stringify(invalid[0]!.meta);
    expect(meta).toContain("saran: digit di luar placeholder");
    // Teks mentah keluaran tidak ikut dicatat.
    expect(meta).not.toContain("Hemat Rp10.000");
  });

  test("tanpa kunci Gemini: UNAVAILABLE tanpa baris", async () => {
    const { user, dir } = await setup();
    const v = await generateNarrative(t.db, user, dir, "DASHBOARD", deps(null));
    expect(v).toMatchObject({ source: "TEMPLATE", status: "UNAVAILABLE" });
    expect(await rows()).toEqual([]);
  });

  test("dua permintaan bersamaan hanya memanggil Gemini sekali", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.DASHBOARD));
    await Promise.all([
      generateNarrative(t.db, user, dir, "DASHBOARD", deps(m.gemini)),
      generateNarrative(t.db, user, dir, "DASHBOARD", deps(m.gemini)),
    ]);
    expect(m.calls.length).toBe(1);
  });
});

describe("baris lama PROMPT_VERSION 2.x (Sesi B1)", () => {
  const OLD_ANALISIS = JSON.stringify({
    ringkasan: "Ringkasan analisis.",
    temuan: [
      { judul: "a", detail: "a" },
      { judul: "b", detail: "b" },
      { judul: "c", detail: "c" },
      { judul: "d", detail: "d" },
    ],
    rekomendasi: [{ aksi: "a" }, { aksi: "b" }, { aksi: "c" }, { aksi: "d" }],
  });

  test("baris GEMINI berbentuk lama dengan hash sama tampil sebagai template", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.ANALISIS));
    await generateNarrative(t.db, user, dir, "ANALISIS", deps(m.gemini));
    await t.db
      .update(aiFeedbacks)
      .set({ narrative: OLD_ANALISIS })
      .where(eq(aiFeedbacks.scope, "ANALISIS"));
    const view = await getNarrative(
      t.db,
      user,
      dir,
      "ANALISIS",
      deps(m.gemini),
    );
    expect(view.source).toBe("TEMPLATE");
    expect(view.content.temuan.length).toBeLessThanOrEqual(
      AI_OUTPUT_LIMITS.ANALISIS.temuanMax,
    );
    expect(m.calls.length).toBe(1);
  });

  test("baris TEMPLATE berbentuk lama saat jeda memakai template baru", async () => {
    const { user, dir } = await setup();
    const clock = { at: START };
    const m = mockGemini(() => fail);
    await generateNarrative(t.db, user, dir, "ANALISIS", deps(m.gemini, clock));
    await t.db
      .update(aiFeedbacks)
      .set({ narrative: OLD_ANALISIS })
      .where(eq(aiFeedbacks.scope, "ANALISIS"));
    const view = await getNarrative(
      t.db,
      user,
      dir,
      "ANALISIS",
      deps(m.gemini, clock),
    );
    expect(view).toMatchObject({ source: "TEMPLATE", status: "COOLDOWN" });
    expect(view.content.temuan.length).toBeLessThanOrEqual(
      AI_OUTPUT_LIMITS.ANALISIS.temuanMax,
    );
  });

  test("baris lama dengan JSON rusak tidak membuat galat", async () => {
    const { user, dir } = await setup();
    const m = mockGemini(() => ok(GOOD.ANALISIS));
    await generateNarrative(t.db, user, dir, "ANALISIS", deps(m.gemini));
    await t.db
      .update(aiFeedbacks)
      .set({ narrative: "{bukan json" })
      .where(eq(aiFeedbacks.scope, "ANALISIS"));
    const view = await getNarrative(
      t.db,
      user,
      dir,
      "ANALISIS",
      deps(m.gemini),
    );
    expect(view.source).toBe("TEMPLATE");
  });
});

describe("kepemilikan", () => {
  test("direktori milik pengguna lain NOT_FOUND", async () => {
    const { dir } = await setup();
    const other = await insertUser(t.db, "b");
    const error = await getNarrative(
      t.db,
      other,
      dir,
      "DASHBOARD",
      deps(null),
    ).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("aman sebelum migrasi 0005", () => {
  test("kolom ai_feedbacks baru belum ada: template UNAVAILABLE, tidak crash", async () => {
    const { user, dir } = await setup();
    await t.client.execute("ALTER TABLE ai_feedbacks DROP COLUMN input_hash");
    const m = mockGemini(() => ok(GOOD.DASHBOARD));
    const v = await generateNarrative(
      t.db,
      user,
      dir,
      "DASHBOARD",
      deps(m.gemini),
    );
    expect(v).toMatchObject({ source: "TEMPLATE", status: "UNAVAILABLE" });
    expect(m.calls.length).toBe(0);
  });

  test("kolom users.ai_consent belum ada: persetujuan tidak tersedia", async () => {
    const { user, dir } = await setup(null);
    await t.client.execute("ALTER TABLE users DROP COLUMN ai_consent");
    expect(await readAiConsent(t.db, user, () => undefined)).toEqual({
      consent: null,
      available: false,
    });
    const v = await getNarrative(t.db, user, dir, "DASHBOARD", deps(null));
    expect(v.status).toBe("UNAVAILABLE");
    const error = await writeAiConsent(
      t.db,
      user,
      "GRANTED",
      START,
      () => undefined,
    ).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "PRECONDITION_FAILED" });
  });

  test("tabel users untuk Better Auth tidak memuat ai_consent", () => {
    expect(Object.keys(getTableColumns(betterAuthSchema.users))).not.toContain(
      "aiConsent",
    );
    expect(Object.keys(getTableColumns(users))).toContain("aiConsent");
  });
});
