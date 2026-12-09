import { describe, expect, test } from "bun:test";

import { computeReverseSimulation } from "@/lib/engine/reverse-simulation";
import { formatRupiah } from "@/lib/format/rupiah";

import {
  NO_SAVING_TEXT,
  feasibilityNote,
  formatDailySaving,
  needsCashflowCaution,
  nominalLimitMessage,
  simulationNotes,
  sliderPosition,
} from "../simulation-notes";

describe("simulation-notes", () => {
  test("sisihan nol atau negatif tidak tampil sebagai angka (PRD 5.5 butir 7)", () => {
    expect(formatDailySaving(-12_500)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(0)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(0.4)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(Number.NaN)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(12_499.5)).toContain("12.500");
  });

  test("matriks pesan kelayakan KD-3: status × kelayakan", () => {
    for (const verdict of [
      "REALISTIS",
      "PERLU_HEMAT",
      "TIDAK_REALISTIS",
    ] as const) {
      expect(feasibilityNote("HEALTHY", verdict)).toBeNull();
    }
    expect(feasibilityNote("CAUTION", "REALISTIS")).toBe(
      "Target realistis, tetapi arus kas berstatus Rawan. Simpan sisa dana untuk kebutuhan mendesak lebih dulu.",
    );
    // Perlu Hemat tetap termasuk realistis.
    expect(feasibilityNote("CAUTION", "PERLU_HEMAT")).toBe(
      feasibilityNote("CAUTION", "REALISTIS"),
    );
    expect(feasibilityNote("CAUTION", "TIDAK_REALISTIS")).toContain(
      "belum terjangkau",
    );
    expect(feasibilityNote("CRITICAL", "REALISTIS")).toContain("Kritis");
    expect(feasibilityNote("CRITICAL", "TIDAK_REALISTIS")).toContain(
      "Tunda target",
    );
  });

  test("pesan realistis tidak menyuruh menunda, pesan tidak realistis tidak menyebut realistis", () => {
    for (const status of ["CAUTION", "CRITICAL"] as const) {
      expect(feasibilityNote(status, "REALISTIS")).toStartWith(
        "Target realistis",
      );
      expect(feasibilityNote(status, "TIDAK_REALISTIS")).not.toContain(
        "realistis",
      );
      for (const v of ["REALISTIS", "TIDAK_REALISTIS"] as const) {
        expect(feasibilityNote(status, v)).not.toMatch(/[Cc]ashflow/);
      }
    }
  });

  test("peringatan arus kas hanya untuk RAWAN dan KRITIS", () => {
    expect(needsCashflowCaution("HEALTHY")).toBe(false);
    expect(needsCashflowCaution("CAUTION")).toBe(true);
    expect(needsCashflowCaution("CRITICAL")).toBe(true);
  });

  test("catatan bunga hanya untuk skenario utang (AC-04.7)", () => {
    expect(simulationNotes("BARANG_IMPIAN")).toHaveLength(2);
    expect(simulationNotes("UTANG")).toContain(
      "Simulasi tidak memperhitungkan bunga",
    );
  });
});

describe("batas nominal Simulasi (B2.1 T6)", () => {
  test("slider berada di ujung bila nilai di luar rentang, nilai asli tidak diubah", () => {
    const value = 3_000_000_000;
    expect(sliderPosition(value, 100_000, 20_000_000)).toBe(20_000_000);
    expect(value).toBe(3_000_000_000);
    expect(sliderPosition(50, 100_000, 20_000_000)).toBe(100_000);
    expect(sliderPosition(Number.NaN, 7, 365)).toBe(7);
    expect(sliderPosition(60, 7, 365)).toBe(60);
  });

  test("pesan batas hanya muncul di atas batas data server", () => {
    expect(nominalLimitMessage(null, 999_999_999)).toBeNull();
    expect(nominalLimitMessage(999_999_999, 999_999_999)).toBeNull();
    expect(nominalLimitMessage(1_000_000_000, 999_999_999)).toBe(
      "Nominal maksimal Rp999.999.999. Kurangi angkanya agar simulasi dapat dihitung dan disimpan.",
    );
  });

  test("nilai besar sampai batas tidak menghasilkan NaN", () => {
    const result = computeReverseSimulation({
      totalIncome: 3_000_000,
      totalExpense: 2_500_000,
      expenseSekunder: 600_000,
      expenseTersier: 400_000,
      currentBalance: 500_000,
      dayCount: 30,
      targetAmount: 999_999_999,
      targetDays: 30,
    });
    for (const value of Object.values(result)) {
      if (typeof value === "number") expect(Number.isFinite(value)).toBe(true);
    }
    expect(result.verdict).toBe("TIDAK_REALISTIS");
    expect(() => formatRupiah(result.extraIncomeTotal)).not.toThrow();
    expect(() => formatRupiah(result.extraIncomePerDay)).not.toThrow();
    expect(() =>
      formatRupiah(Math.ceil(result.requiredDailySaving)),
    ).not.toThrow();
  });
});
