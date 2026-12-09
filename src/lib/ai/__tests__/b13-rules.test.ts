// Aturan Sesi B1.3 (docs/KEPUTUSAN.md K34 butir 4): satuan hari. Daftar putih
// langkah RUNWAY (K34 butir 3) dibatalkan K35. Tanpa panggilan Gemini.
import { describe, expect, test } from "bun:test";

import { AI_SCOPES, buildPayload, posLabels, type AiScope } from "../payload";
import { placeholderValues } from "../render";
import { validateOutput } from "../schema";
import { buildTemplate } from "../template";
import { conditionInputs, padToMin, type Condition } from "./fixtures";

const CONDITIONS: Condition[] = ["SEHAT", "RAWAN", "KRITIS"];

function setup<S extends AiScope>(scope: S, condition: Condition) {
  const inputs = conditionInputs(condition);
  const payload = buildPayload(scope, inputs);
  return {
    payload,
    display: placeholderValues(scope, payload, posLabels(inputs)),
  };
}

const RUNWAY_BASE = {
  ringkasan: "Dana tidak cukup sampai akhir bulan dengan pola sekarang.",
  langkah: [{ aksi: "Tahan pengeluaran harian di bawah {batas_aman_harian}." }],
};

function runwayIssues(
  patch: Record<string, unknown>,
  condition: Condition = "RAWAN",
): string[] {
  const r = validateOutput(
    "RUNWAY",
    padToMin({ ...RUNWAY_BASE, ...patch }),
    setup("RUNWAY", condition).display,
  );
  return r.ok ? [] : r.issues;
}

describe("D: satuan hari", () => {
  test("placeholder jumlah hari diikuti kata hari lolos", () => {
    expect(
      runwayIssues({
        ringkasan: "Dana harus cukup untuk {sisa_hari} hari lagi.",
      }),
    ).toEqual([]);
  });

  test("huruf besar kecil dan spasi ganda diterima", () => {
    expect(
      runwayIssues({
        ringkasan: "Dana harus cukup untuk {sisa_hari}  HARI lagi.",
      }),
    ).toEqual([]);
  });

  test("kata lain sesudahnya atau teks berakhir di placeholder ditolak", () => {
    expect(
      runwayIssues({
        ringkasan: "Tren turun selama {periode_hari} dengan pola tetap.",
      }),
    ).toEqual(["ringkasan: satuan hari hilang"]);
    expect(
      runwayIssues({
        ringkasan: "Pola belanja terpantau selama {periode_hari}",
      }),
    ).toEqual(["ringkasan: satuan hari hilang"]);
    expect(
      runwayIssues({
        ringkasan: "Pola belanja terpantau selama {periode_hari}.",
      }),
    ).toEqual(["ringkasan: satuan hari hilang"]);
  });

  test("kata hari dua kali ditolak sebagai satuan hari ganda", () => {
    expect(
      runwayIssues({
        ringkasan: "Dana cukup untuk {sisa_hari} hari hari lagi.",
      }),
    ).toEqual(["ringkasan: satuan hari ganda"]);
  });

  test("berlaku di scope lain", () => {
    const { display } = setup("ANALISIS", "RAWAN");
    const r = validateOutput(
      "ANALISIS",
      padToMin({
        ringkasan: "Belanja Primer paling besar selama {periode_hari}.",
        temuan: [{ judul: "Primer paling berat", detail: "Kos mendominasi." }],
        rekomendasi: [
          {
            aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
          },
        ],
      }),
      display,
    );
    expect(r.ok ? [] : r.issues).toEqual(["ringkasan: satuan hari hilang"]);
  });

  test.each(
    AI_SCOPES.flatMap((s) => CONDITIONS.map((c) => [s, c])) as [
      AiScope,
      Condition,
    ][],
  )("template %s %s lolos", (scope, c) => {
    const { payload, display } = setup(scope, c);
    const r = validateOutput(scope, buildTemplate(scope, payload), display);
    expect(r.ok ? [] : r.issues).toEqual([]);
  });
});
