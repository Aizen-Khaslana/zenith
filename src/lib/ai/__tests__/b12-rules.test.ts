// Aturan isi ANALISIS Sesi B1.2 (docs/KEPUTUSAN.md K33). Tanpa panggilan Gemini.
import { describe, expect, test } from "bun:test";

import { buildPayload, posLabels, type AnalisisPayload } from "../payload";
import { allowedPlaceholders, buildUserMessage } from "../prompt";
import { placeholderValues } from "../render";
import { validateOutput } from "../schema";
import { analisisTemplate } from "../template";
import { conditionInputs, type Condition } from "./fixtures";

const CONDITIONS: Condition[] = ["SEHAT", "RAWAN", "KRITIS"];

function setup(condition: Condition = "RAWAN", noSaving = false) {
  const inputs = conditionInputs(condition);
  const base = buildPayload("ANALISIS", inputs);
  const payload: AnalisisPayload = noSaving
    ? {
        ...base,
        skenario_hemat: base.skenario_hemat.map((s) => ({
          ...s,
          hemat_per_hari: 0,
        })),
      }
    : base;
  return {
    payload,
    display: placeholderValues("ANALISIS", payload, posLabels(inputs)),
  };
}

const GOOD = {
  ringkasan: "Belanja Primer jauh melampaui Sekunder dan Tersier.",
  temuan: [
    { judul: "Primer paling berat", detail: "Kos dan makan mendominasi." },
  ],
  rekomendasi: [
    {
      aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
    },
  ],
};

function issues(
  patch: Record<string, unknown>,
  condition: Condition = "RAWAN",
  noSaving = false,
): string[] {
  const r = validateOutput(
    "ANALISIS",
    { ...GOOD, ...patch },
    setup(condition, noSaving).display,
  );
  return r.ok ? [] : r.issues;
}

describe("C1: rekomendasi ANALISIS hanya bernominal skenario", () => {
  test("placeholder skenario diterima", () => {
    expect(issues({})).toEqual([]);
  });

  test.each([
    "pengeluaran_tersier",
    "pengeluaran_primer",
    "pos_1_nominal",
    "pemasukan_internal",
  ])("nominal {%s} ditolak sebagai placeholder tidak dikenal", (name) => {
    expect(
      issues({ rekomendasi: [{ aksi: `Pangkas Tersier senilai {${name}}.` }] }),
    ).toContain(`rekomendasi.0.aksi: placeholder tidak dikenal {${name}}`);
  });

  test("placeholder kategori tetap diizinkan", () => {
    expect(
      issues({
        rekomendasi: [
          {
            aksi: "Pangkas belanja {pos_1_tier} agar hemat {skenario_2_hemat_per_hari}.",
          },
        ],
      }),
    ).toEqual([]);
  });

  test("daftar rekomendasi hanya skenario dan kategori", () => {
    const names = Object.keys(setup().display);
    for (const n of allowedPlaceholders("ANALISIS", "saran", names)) {
      expect(/^skenario_\d+_(pangkas|hemat_per_hari)$|_tier$/.test(n)).toBe(
        true,
      );
    }
  });

  test("tanpa skenario hemat: placeholder skenario tidak ditawarkan dan rekomendasi tanpa nominal diterima", () => {
    const { payload, display } = setup("RAWAN", true);
    expect(Object.keys(display).some((n) => n.startsWith("skenario_"))).toBe(
      false,
    );
    expect(buildUserMessage("ANALISIS", payload)).not.toContain("{skenario_");
    expect(
      issues(
        {
          rekomendasi: [{ aksi: "Tunda belanja Tersier sampai bulan depan." }],
        },
        "RAWAN",
        true,
      ),
    ).toEqual([]);
  });

  test("dengan skenario hemat, rekomendasi tanpa nominal tetap ditolak", () => {
    expect(
      issues({
        rekomendasi: [{ aksi: "Tunda belanja Tersier sampai bulan depan." }],
      }),
    ).toEqual(["rekomendasi.0.aksi: saran tanpa placeholder nominal"]);
  });
});

describe("C2: ringkasan ANALISIS tanpa kata status", () => {
  test.each(CONDITIONS.map((c) => [c]))(
    "%s: kata status yang sama dengan server tetap ditolak di ringkasan",
    (condition) => {
      const word = condition.charAt(0) + condition.slice(1).toLowerCase();
      expect(
        issues(
          {
            ringkasan: `Arus kas berada pada status ${word} selama periode ini.`,
          },
          condition,
        ),
      ).toEqual(["ringkasan: kata status di ringkasan ANALISIS"]);
    },
  );

  test("kata status di temuan hanya diatur aturan kesesuaian K28", () => {
    expect(
      issues({
        temuan: [
          { judul: "Primer paling berat", detail: "Kondisi Rawan bertahan." },
        ],
      }),
    ).toEqual([]);
  });

  test("prompt ANALISIS meminta ringkasan tentang pola, bukan status", () => {
    const msg = buildUserMessage("ANALISIS", setup().payload);
    expect(msg).toContain("bukan status kesehatan");
    expect(msg).toContain(
      'Salah: "Pangkas Tersier senilai {pengeluaran_tersier}."',
    );
  });
});

describe("C3: template ANALISIS lolos validator baru", () => {
  test.each(
    CONDITIONS.flatMap((c) => [
      [c, false],
      [c, true],
    ]) as [Condition, boolean][],
  )("%s (tanpa skenario hemat: %p)", (condition, noSaving) => {
    const { payload, display } = setup(condition, noSaving);
    const r = validateOutput("ANALISIS", analisisTemplate(payload), display);
    expect(r.ok ? [] : r.issues).toEqual([]);
  });
});
