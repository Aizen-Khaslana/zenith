import { describe, expect, test } from "bun:test";

import { AI_SCOPES, buildPayload, posLabels, trendDirection } from "../payload";
import {
  buildContext,
  buildUserMessage,
  placeholderMeaning,
  placeholderUnit,
} from "../prompt";
import { placeholderValues } from "../render";
import {
  LONG_LABEL,
  SECRET_LABELS,
  sampleInputs,
  sampleTransactions,
} from "./fixtures";

const USER_NAME = "Pengguna Rahasia";
const USER_EMAIL = "rahasia@example.com";
const DIRECTORY_NAME = "Direktori Rahasia";

describe("payload AI tidak membocorkan data pribadi (K14)", () => {
  const inputs = sampleInputs();

  test.each(AI_SCOPES.map((s) => [s]))(
    "%s: payload dan user message bersih",
    (scope) => {
      const payload = buildPayload(scope, inputs);
      const sent = buildUserMessage(scope, payload);
      for (const label of [
        ...SECRET_LABELS,
        "Kiriman Orang Tua",
        "Honor Asisten",
      ]) {
        expect(sent).not.toContain(label);
      }
      for (const secret of [USER_NAME, USER_EMAIL, DIRECTORY_NAME]) {
        expect(sent).not.toContain(secret);
      }
      // Tidak ada daftar transaksi: tidak ada tanggal transaksi selain rekap.
      expect(sent).not.toContain("2026-11-02");
    },
  );

  test("nama pos hanya muncul di nilai tampilan", () => {
    const payload = buildPayload("ANALISIS", inputs);
    const display = placeholderValues("ANALISIS", payload, posLabels(inputs));
    expect(Object.values(display)).toContain(posLabels(inputs).pos[0]!);
    const forAi = placeholderValues("ANALISIS", payload, null);
    expect(forAi.pos_1).toBe("nama pos peringkat 1");
  });

  test("nama pos panjang dipotong saat ditampilkan", () => {
    const tx = sampleTransactions([LONG_LABEL, ...SECRET_LABELS.slice(1)]);
    const longInputs = sampleInputs({ transactions: tx });
    const payload = buildPayload("ANALISIS", longInputs);
    const display = placeholderValues(
      "ANALISIS",
      payload,
      posLabels(longInputs),
    );
    const names = Object.entries(display)
      .filter(([k]) => /^pos_\d$/.test(k))
      .map(([, v]) => v);
    for (const name of names) expect(name.length).toBeLessThanOrEqual(40);
  });
});

describe("isi payload", () => {
  const inputs = sampleInputs();

  test("blok umum memakai kode Indonesia", () => {
    const p = buildPayload("DASHBOARD", inputs);
    expect(["SEHAT", "RAWAN", "KRITIS"]).toContain(p.status_kesehatan);
    expect(p.periode_hari).toBe(inputs.analytics.dayCount);
    expect(p.jumlah_transaksi).toBe(inputs.analytics.rowCount);
  });

  test("ANALISIS: pos teratas maksimal lima tanpa label, skenario hemat dihitung server", () => {
    const p = buildPayload("ANALISIS", inputs);
    expect(p.pos_teratas.length).toBe(5);
    const first = p.pos_teratas[0]!;
    expect(Object.keys(first).sort()).toEqual([
      "nominal",
      "peringkat",
      "persen",
      "tier",
    ]);
    expect(first.peringkat).toBe(1);
    expect(p.skenario_hemat.map((s) => s.pangkas_persen)).toEqual([25, 50]);
    const t = inputs.analytics.expenseTersier;
    const n = inputs.analytics.dayCount;
    expect(p.skenario_hemat[0]!.hemat_per_hari).toBe(
      Math.round((t * 25) / (100 * n)),
    );
    expect(p.pemasukan_per_sumber).toEqual({
      INTERNAL: 2_000_000,
      EKSTERNAL: 300_000,
    });
    expect(p.rekap_bulanan).toBeNull();
  });

  test("RUNWAY: kelebihan per hari tidak negatif dan kode peringatan ikut", () => {
    const p = buildPayload("RUNWAY", inputs);
    expect(p.kelebihan_per_hari).toBeGreaterThanOrEqual(0);
    expect(p.kode_peringatan).toEqual(["W-04"]);
    expect(["TINGGI", "SEDANG", "RENDAH"]).toContain(p.tingkat_risiko);
  });

  test("arah tren dari kemiringan regresi", () => {
    expect(
      trendDirection({ slopeM: null, dayCount: 30, burnRate: 1000 }),
    ).toBeNull();
    expect(trendDirection({ slopeM: 1, dayCount: 30, burnRate: 1000 })).toBe(
      "STABIL",
    );
    expect(trendDirection({ slopeM: 10, dayCount: 30, burnRate: 1000 })).toBe(
      "NAIK",
    );
    expect(trendDirection({ slopeM: -10, dayCount: 30, burnRate: 1000 })).toBe(
      "TURUN",
    );
  });
});

describe("user message hanya nama placeholder (K23)", () => {
  const inputs = sampleInputs();
  const BATAS = "Batas panjang";

  test.each(AI_SCOPES.map((s) => [s]))(
    "%s: tanpa digit di luar placeholder dan tanpa nilai",
    (scope) => {
      const payload = buildPayload(scope, inputs);
      const message = buildUserMessage(scope, payload);
      // Batas panjang karakter adalah instruksi, bukan data.
      const body = message
        .split("\n")
        .filter((line) => !line.startsWith(BATAS))
        .join("\n");
      const stripped = body.replace(/\{[a-z0-9_]+\}/g, "");
      expect(stripped).not.toMatch(/\d/);
      const display = placeholderValues(scope, payload, posLabels(inputs));
      for (const [name, value] of Object.entries(display)) {
        expect(message).toContain(`{${name}}`);
        // Nama placeholder boleh berdigit ({pos_3}), jadi nilai dicari di luarnya.
        if (/\d/.test(value)) expect(stripped).not.toContain(value);
      }
      expect(message).not.toMatch(/Rp\s?\d/);
    },
  );

  test("kunci konteks tidak sama dengan nama placeholder mana pun (K24)", () => {
    const allNames = new Set<string>();
    for (const scope of AI_SCOPES) {
      const payload = buildPayload(scope, inputs);
      for (const n of Object.keys(placeholderValues(scope, payload, null)))
        allNames.add(n);
    }
    for (const scope of AI_SCOPES) {
      for (const key of Object.keys(
        buildContext(scope, buildPayload(scope, inputs)),
      )) {
        expect(key.startsWith("konteks_")).toBe(true);
        expect(allNames.has(key)).toBe(false);
      }
    }
  });

  test("setiap placeholder punya arti", () => {
    for (const scope of AI_SCOPES) {
      const payload = buildPayload(scope, inputs);
      for (const name of Object.keys(placeholderValues(scope, payload, null))) {
        expect(placeholderMeaning(name)).not.toBeNull();
      }
    }
    expect(placeholderMeaning("tidak_ada")).toBeNull();
  });

  test("konteks memuat label kualitatif", () => {
    const runway = buildUserMessage("RUNWAY", buildPayload("RUNWAY", inputs));
    expect(runway).toContain('"konteks_tingkat_risiko"');
    expect(runway).toContain('"konteks_arah_tren"');
    expect(runway).toContain('"konteks_status_kesehatan"');
    const analisis = buildUserMessage(
      "ANALISIS",
      buildPayload("ANALISIS", inputs),
    );
    expect(analisis).toContain('"konteks_urutan_tier_terbesar"');
    expect(analisis).not.toContain("skenario_hemat");
  });
});

describe("satuan placeholder sesuai nilai terender (K25)", () => {
  const inputs = sampleInputs();
  const CHECKS = {
    RUPIAH: (v: string) => v.startsWith("Rp") && !v.endsWith("per hari"),
    RUPIAH_HARIAN: (v: string) => /^Rp[\d.]+ per hari$/.test(v),
    PERSEN: (v: string) => v.endsWith("%"),
    TANGGAL: (v: string) => /^\d{1,2} [A-Z][a-z]+ \d{4}$/.test(v),
    HARI: (v: string) => /^[\d.,]+$/.test(v),
    ANGKA: (v: string) => /^[\d.,]+$/.test(v),
    TEKS: (v: string) => !v.startsWith("Rp") && !v.endsWith("%"),
  } as const;

  test.each(AI_SCOPES.map((s) => [s]))("%s", (scope) => {
    const payload = buildPayload(scope, inputs);
    const display = placeholderValues(scope, payload, posLabels(inputs));
    for (const [name, value] of Object.entries(display)) {
      const unit = placeholderUnit(name);
      expect({ name, unit, ok: CHECKS[unit](value) }).toEqual({
        name,
        unit,
        ok: true,
      });
    }
  });
});
