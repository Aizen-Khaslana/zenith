import { describe, expect, test } from "bun:test";

import {
  computeRemainingDays,
  computeSafeLimit,
  heaviestTier,
} from "../safe-limit";

// H_sisa dan kategori terbebani (PRD 7.6, isu 5, PRD Bagian 9).
describe("computeRemainingDays", () => {
  test.each([
    ["2026-11-30", 31], // sisa 0 hari: 0 + 31 hari Desember (D-09)
    ["2026-11-27", 34], // sisa 3 hari: 3 + 31
    ["2026-11-24", 37], // sisa 6 hari: 6 + 31
    ["2026-11-23", 7], // sisa 7 hari: tanpa tambahan
    ["2026-11-14", 16], // D-01
    ["2026-12-31", 31], // pergantian tahun: 0 + 31 hari Januari
    ["2027-01-31", 28], // bulan berikutnya Februari 2027
    ["2028-01-31", 29], // Februari tahun kabisat
  ])("%p menghasilkan %p", (periodEnd, expected) => {
    expect(computeRemainingDays(periodEnd)).toBe(expected);
  });
});

describe("computeSafeLimit", () => {
  test("D-09: H_sisa 31 dan B_safe 19.774", () => {
    expect(
      computeSafeLimit({
        periodEnd: "2026-11-30",
        currentBalance: 613_000,
        totalExpense: 1_337_000,
        expensePrimer: 463_000,
        expenseSekunder: 215_000,
        expenseTersier: 659_000,
      }),
    ).toEqual({
      dailyLimit: 19_774,
      remainingDays: 31,
      burdenedTier: "TERSIER",
    });
  });

  test("S_now <= 0 tidak menghasilkan batas aman", () => {
    const r = computeSafeLimit({
      periodEnd: "2026-11-07",
      currentBalance: -300_000,
      totalExpense: 100,
      expensePrimer: 100,
      expenseSekunder: 0,
      expenseTersier: 0,
    });
    expect(r.dailyLimit).toBeNull();
  });

  test("tanpa pengeluaran, kategori terbebani tidak tersedia", () => {
    const r = computeSafeLimit({
      periodEnd: "2026-11-07",
      currentBalance: 100_000,
      totalExpense: 0,
      expensePrimer: 0,
      expenseSekunder: 0,
      expenseTersier: 0,
    });
    expect(r.burdenedTier).toBeNull();
  });
});

describe("heaviestTier: seri memprioritaskan Tersier, lalu Sekunder, lalu Primer", () => {
  test.each([
    [{ PRIMER: 100, SEKUNDER: 100, TERSIER: 100 }, "TERSIER"],
    [{ PRIMER: 100, SEKUNDER: 100, TERSIER: 50 }, "SEKUNDER"],
    [{ PRIMER: 100, SEKUNDER: 50, TERSIER: 100 }, "TERSIER"],
    [{ PRIMER: 200, SEKUNDER: 100, TERSIER: 100 }, "PRIMER"],
  ] as const)("%p menghasilkan %p", (totals, expected) => {
    expect(heaviestTier(totals)).toBe(expected);
  });
});
