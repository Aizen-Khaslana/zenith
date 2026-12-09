// Aturan Sesi B1.2 (docs/KEPUTUSAN.md K33) yang dipertahankan K35: skenario
// hemat hanya ditawarkan bila hematnya lebih dari nol. Daftar putih
// rekomendasi ANALISIS dan larangan kata status di ringkasan ANALISIS
// dibatalkan K35 (tesnya di b14-rules.test.ts). Tanpa panggilan Gemini.
import { describe, expect, test } from "bun:test";

import { buildPayload, posLabels, type AnalisisPayload } from "../payload";
import { buildUserMessage } from "../prompt";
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

describe("skenario hemat hanya bila hematnya lebih dari nol", () => {
  test("dengan hemat: skenario ditawarkan", () => {
    const { payload, display } = setup();
    expect(Object.keys(display)).toContain("skenario_1_hemat_per_hari");
    expect(buildUserMessage("ANALISIS", payload)).toContain(
      "{skenario_1_hemat_per_hari}",
    );
  });

  test("tanpa hemat: skenario tidak ditawarkan", () => {
    const { payload, display } = setup("RAWAN", true);
    expect(Object.keys(display).some((n) => n.startsWith("skenario_"))).toBe(
      false,
    );
    expect(buildUserMessage("ANALISIS", payload)).not.toContain("{skenario_");
  });
});

describe("template ANALISIS", () => {
  test.each(CONDITIONS.map((c) => [c]))(
    "%s dengan skenario lolos validator",
    (condition) => {
      const { payload, display } = setup(condition);
      const r = validateOutput("ANALISIS", analisisTemplate(payload), display);
      expect(r.ok ? [] : r.issues).toEqual([]);
    },
  );

  // Tercatat di Laporan B1.4: cabang tanpa skenario memakai teks B1.2 tanpa
  // nominal, sedangkan aturan wajib nominal mengikuti b2-visual. Template
  // tidak divalidasi saat runtime, jadi ini hanya dikunci agar terlihat.
  test.each(CONDITIONS.map((c) => [c]))(
    "%s tanpa skenario: hanya rekomendasi pertama tanpa nominal",
    (condition) => {
      const { payload, display } = setup(condition, true);
      const out = analisisTemplate(payload);
      expect(out.rekomendasi[0]!.aksi).not.toContain("{");
      const r = validateOutput("ANALISIS", out, display);
      expect(r.ok ? [] : r.issues).toEqual([
        "rekomendasi.0.aksi: saran tanpa placeholder nominal",
      ]);
    },
  );
});
