import { describe, expect, test } from "bun:test";

import {
  NO_SAVING_TEXT,
  formatDailySaving,
  needsCashflowCaution,
  simulationNotes,
} from "../simulation-notes";

describe("simulation-notes", () => {
  test("sisihan nol atau negatif tidak tampil sebagai angka (PRD 5.5 butir 7)", () => {
    expect(formatDailySaving(-12_500)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(0)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(0.4)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(Number.NaN)).toBe(NO_SAVING_TEXT);
    expect(formatDailySaving(12_499.5)).toContain("12.500");
  });

  test("peringatan cashflow hanya untuk RAWAN dan KRITIS", () => {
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
