import { describe, expect, test } from "bun:test";

import { computeInputHash, canonicalJson } from "../hash";
import { AI_SCOPES, buildPayload, posLabels, type AiScope } from "../payload";
import { placeholderValues, renderContent } from "../render";
import { validateOutput } from "../schema";
import { buildTemplate } from "../template";
import {
  LONG_LABEL,
  SECRET_LABELS,
  sampleInputs,
  sampleTransactions,
} from "./fixtures";

function setup(scope: AiScope, inputs = sampleInputs()) {
  const payload = buildPayload(scope, inputs);
  return {
    payload,
    display: placeholderValues(scope, payload, posLabels(inputs)),
  };
}

const validDashboard = {
  judul: "Belanja harian mulai menggerus saldo.",
  poin: [
    { ikon: "UANG", teks: "Pos {pos_1} paling banyak menyerap uang." },
    { ikon: "TREN", teks: "Pengeluaran harian cenderung {arah_tren}." },
  ],
  saran: "Kurangi jajan harian sebesar {kelebihan_per_hari}.",
};

describe("validateOutput", () => {
  const { display } = setup("DASHBOARD");

  test("keluaran sah lolos", () => {
    expect(validateOutput("DASHBOARD", validDashboard, display).ok).toBe(true);
  });

  test("placeholder tidak dikenal ditolak", () => {
    const r = validateOutput(
      "DASHBOARD",
      { ...validDashboard, saran: "Simpan {uang_rahasia}." },
      display,
    );
    expect(r.ok).toBe(false);
  });

  test("digit di luar placeholder ditolak", () => {
    const r = validateOutput(
      "DASHBOARD",
      { ...validDashboard, saran: "Hemat Rp10.000 hari ini." },
      display,
    );
    expect(r.ok).toBe(false);
  });

  test("tanda hubung panjang dan markdown ditolak", () => {
    expect(
      validateOutput(
        "DASHBOARD",
        { ...validDashboard, saran: "Hemat \u2014 sekarang." },
        display,
      ).ok,
    ).toBe(false);
    expect(
      validateOutput(
        "DASHBOARD",
        { ...validDashboard, saran: "**Hemat** sekarang." },
        display,
      ).ok,
    ).toBe(false);
  });

  test("panjang dihitung setelah placeholder diganti", () => {
    const filler = "a".repeat(
      110 - "Saldo .".length - display.saldo_sekarang!.length + 1,
    );
    const r = validateOutput(
      "DASHBOARD",
      {
        ...validDashboard,
        poin: [
          validDashboard.poin[0],
          { ikon: "RUNWAY", teks: `Saldo {saldo_sekarang}${filler}.` },
        ],
      },
      display,
    );
    expect(r.ok).toBe(false);
  });

  test("struktur salah ditolak", () => {
    expect(
      validateOutput(
        "DASHBOARD",
        { ...validDashboard, poin: [] },
        display,
      ).ok,
    ).toBe(false);
    expect(
      validateOutput(
        "DASHBOARD",
        {
          ...validDashboard,
          poin: [{ ikon: "BINTANG", teks: "x" }, validDashboard.poin[0]],
        },
        display,
      ).ok,
    ).toBe(false);
    expect(
      validateOutput(
        "ANALISIS",
        { ringkasan: "x", temuan: [], rekomendasi: [] },
        display,
      ).ok,
    ).toBe(false);
  });
});

describe("template lolos validasi yang sama dengan keluaran AI", () => {
  const variants = {
    sampel: sampleInputs(),
    labelPanjang: sampleInputs({
      transactions: sampleTransactions([LONG_LABEL, ...SECRET_LABELS.slice(1)]),
    }),
    saldoHabis: sampleInputs({
      openingBalance: 0,
      transactions: sampleTransactions().filter(
        (t) => t.type === "PENGELUARAN",
      ),
    }),
    tanpaPengeluaran: sampleInputs({
      transactions: sampleTransactions().filter((t) => t.type === "PEMASUKAN"),
    }),
    peringatan: sampleInputs({ warningCodes: ["W-01", "W-02", "W-04"] }),
  };

  for (const [name, inputs] of Object.entries(variants)) {
    test.each(AI_SCOPES.map((s) => [s]))(`${name}: %s`, (scope) => {
      const { payload, display } = setup(scope, inputs);
      const template = buildTemplate(scope, payload);
      const result = validateOutput(scope, template, display);
      // Tanpa pengeluaran tidak ada nominal yang bermakna untuk rekomendasi,
      // jadi template sengaja hanya meminta pencatatan (pengecualian K27).
      const allowed =
        name === "tanpaPengeluaran" && scope === "ANALISIS"
          ? ["rekomendasi.0.aksi: saran tanpa placeholder nominal"]
          : [];
      if (!result.ok) expect(result.issues).toEqual(allowed);
      const rendered = JSON.stringify(renderContent(template, display));
      expect(rendered).not.toMatch(/\{[a-z0-9_]+\}/);
      expect(rendered).not.toMatch(/[\u2013\u2014]/);
      expect(rendered).not.toMatch(
        /PRIMER|SEKUNDER|TERSIER|ESTIMASI_RATA_RATA/,
      );
    });
  }

  test("judul DASHBOARD mengikuti status", () => {
    const payload = buildPayload("DASHBOARD", sampleInputs());
    const t = buildTemplate("DASHBOARD", {
      ...payload,
      status_kesehatan: "KRITIS",
    });
    expect(t.judul).toBe("Pengeluaran sudah melampaui pemasukan.");
    const s = buildTemplate("DASHBOARD", {
      ...payload,
      status_kesehatan: "SEHAT",
      ncf_persen: 25,
    });
    expect(s.judul).toBe(
      "Pemasukan masih menutup pengeluaran dengan sisa yang cukup.",
    );
    // Judul tidak memakai placeholder kartu (K27).
    expect(s.judul).not.toMatch(/\{/);
  });
});

describe("input_hash (K11)", () => {
  test("urutan kunci tidak memengaruhi hash", () => {
    expect(canonicalJson({ b: 1, a: { d: [2, 1], c: null } })).toBe(
      '{"a":{"c":null,"d":[2,1]},"b":1}',
    );
    expect(computeInputHash("RUNWAY", { a: 1, b: 2 })).toBe(
      computeInputHash("RUNWAY", { b: 2, a: 1 }),
    );
  });

  test("scope, versi engine, versi prompt, dan data mengubah hash", () => {
    const base = computeInputHash("RUNWAY", { a: 1 });
    expect(computeInputHash("ANALISIS", { a: 1 })).not.toBe(base);
    expect(computeInputHash("RUNWAY", { a: 2 })).not.toBe(base);
    expect(
      computeInputHash(
        "RUNWAY",
        { a: 1 },
        { engine: "9.9.9", prompt: "1.0.0" },
      ),
    ).not.toBe(base);
    expect(
      computeInputHash(
        "RUNWAY",
        { a: 1 },
        { engine: "1.1.0", prompt: "9.9.9" },
      ),
    ).not.toBe(base);
  });
});
