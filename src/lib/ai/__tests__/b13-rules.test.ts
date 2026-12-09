// Aturan Sesi B1.3 (docs/KEPUTUSAN.md K34): daftar putih langkah RUNWAY dan
// satuan hari. Tanpa panggilan Gemini.
import { describe, expect, test } from "bun:test";

import { AI_RUNWAY_LANGKAH_PLACEHOLDERS } from "@/lib/config/constants";

import { AI_SCOPES, buildPayload, posLabels, type AiScope } from "../payload";
import { allowedPlaceholders, buildUserMessage } from "../prompt";
import { placeholderValues } from "../render";
import { validateOutput } from "../schema";
import { buildTemplate } from "../template";
import { conditionInputs, type Condition } from "./fixtures";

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
    { ...RUNWAY_BASE, ...patch },
    setup("RUNWAY", condition).display,
  );
  return r.ok ? [] : r.issues;
}

const step = (aksi: string) => ({ langkah: [{ aksi }] });

describe("C: daftar putih langkah RUNWAY", () => {
  test("payload RUNWAY tidak memuat skenario", () => {
    for (const c of CONDITIONS) {
      const names = Object.keys(setup("RUNWAY", c).display);
      expect(names.some((n) => n.startsWith("skenario_"))).toBe(false);
    }
  });

  test.each(["burn_rate", "saldo_sekarang", "sisa_hari", "tanggal_habis"])(
    "{%s} di langkah ditolak sebagai placeholder tidak dikenal",
    (name) => {
      expect(
        runwayIssues(step(`Batasi pengeluaran sampai {${name}} saja.`)),
      ).toContain(`langkah.0.aksi: placeholder tidak dikenal {${name}}`);
    },
  );

  test("batas_aman_harian dan kelebihan_per_hari diterima", () => {
    expect(runwayIssues({})).toEqual([]);
    expect(
      runwayIssues(
        step("Kurangi pengeluaran harian sebesar {kelebihan_per_hari}."),
      ),
    ).toEqual([]);
  });

  test("allowedPlaceholders mengikuti ketersediaan", () => {
    const allowed = (c: Condition) =>
      allowedPlaceholders(
        "RUNWAY",
        "saran",
        Object.keys(setup("RUNWAY", c).display),
      ).sort();
    // Saldo positif: batas aman dan selisihnya tersedia.
    expect(allowed("RAWAN")).toEqual(
      [...AI_RUNWAY_LANGKAH_PLACEHOLDERS].sort(),
    );
    // Saldo negatif: batas aman null, selisih ikut tidak ada.
    expect(setup("RUNWAY", "KRITIS").payload.batas_aman_harian).toBeNull();
    expect(allowed("KRITIS")).toEqual([]);
  });

  test("tanpa placeholder nominal tersedia, langkah tanpa nominal diterima", () => {
    expect(
      runwayIssues(
        step("Tunda belanja Tersier sampai ada pemasukan baru."),
        "KRITIS",
      ),
    ).toEqual([]);
    // Dengan batas aman tersedia, langkah tanpa nominal tetap ditolak.
    expect(
      runwayIssues(step("Tunda belanja Tersier sampai ada pemasukan baru.")),
    ).toEqual(["langkah.0.aksi: saran tanpa placeholder nominal"]);
  });

  test("prompt memuat contoh salah burn_rate sebagai batas aman", () => {
    const msg = (c: Condition) =>
      buildUserMessage("RUNWAY", setup("RUNWAY", c).payload);
    expect(msg("RAWAN")).toContain(
      'Salah: "Batasi pengeluaran harian sampai batas aman {burn_rate}."',
    );
    expect(msg("RAWAN")).toContain(
      'Benar: "Tahan pengeluaran harian di bawah {batas_aman_harian}."',
    );
    expect(msg("KRITIS")).toContain("tulis langkah tanpa nominal");
    expect(msg("KRITIS")).not.toContain("Benar:");
  });

  test.each(CONDITIONS.map((c) => [c]))("template RUNWAY %s lolos", (c) => {
    const { payload, display } = setup("RUNWAY", c);
    const r = validateOutput(
      "RUNWAY",
      buildTemplate("RUNWAY", payload),
      display,
    );
    expect(r.ok ? [] : r.issues).toEqual([]);
  });
});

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
      {
        ringkasan: "Belanja Primer paling besar selama {periode_hari}.",
        temuan: [{ judul: "Primer paling berat", detail: "Kos mendominasi." }],
        rekomendasi: [
          {
            aksi: "Pangkas Tersier {skenario_1_pangkas} agar hemat {skenario_1_hemat_per_hari}.",
          },
        ],
      },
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
