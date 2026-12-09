import { describe, expect, test } from "bun:test";

import {
  computeHealth,
  computeHealthStatus,
  computeSaldoSekarat,
} from "../health";

// Status utama PRD 7.2 dengan bilangan bulat; Saldo Sekarat indikator
// terpisah yang tidak memengaruhi status (docs/KEPUTUSAN.md K1).
describe("computeHealthStatus (PRD 7.2, K1)", () => {
  test.each([
    // [I, E, status]
    [100_000, 80_000, "HEALTHY"], // tepat 20% (AC-02.5)
    [100_000, 80_001, "CAUTION"], // 19,999% (AC-02.5)
    [300_000, 300_000, "CAUTION"], // tepat 0% (D-07)
    [1_000_000, 1_300_000, "CRITICAL"], // negatif (D-02)
    [0, 500_000, "CRITICAL"], // I = 0 dengan E > 0 (D-03)
    [1_500_000, 0, "HEALTHY"], // tanpa pengeluaran (D-04)
    [999_999_999 * 5_000, 999_999_999 * 4_000, "HEALTHY"], // nilai terbesar, tetap eksak
  ] as const)("I=%p, E=%p menghasilkan %p", (income, expense, status) => {
    expect(computeHealthStatus(income, expense)).toBe(status);
  });
});

describe("computeSaldoSekarat (K1)", () => {
  const base = {
    openingBalance: 0,
    totalIncome: 1_000_000,
    totalExpense: 500_000,
    currentBalance: 500_000,
    dayCount: 10,
  };

  test("null saat saldo aman", () => {
    expect(computeSaldoSekarat(base)).toBeNull();
  });

  test("saldo habis atau minus", () => {
    expect(computeSaldoSekarat({ ...base, currentBalance: 0 })).toBe(
      "Saldo kas sudah habis atau minus.",
    );
  });

  test("saldo tepat 10% dari total dana masuk", () => {
    expect(
      computeSaldoSekarat({
        ...base,
        totalExpense: 900_000,
        currentBalance: 100_000,
        dayCount: 100,
      }),
    ).toContain("10%");
  });

  test("runway tepat 3 hari (S_now × N = 3 × E)", () => {
    expect(
      computeSaldoSekarat({ ...base, currentBalance: 150_000, dayCount: 10 }),
    ).toContain("3 hari");
    expect(
      computeSaldoSekarat({ ...base, currentBalance: 150_001, dayCount: 10 }),
    ).toBeNull();
  });

  test("tanpa pengeluaran tidak memicu syarat runway", () => {
    expect(
      computeSaldoSekarat({
        ...base,
        totalExpense: 0,
        currentBalance: 1_000_000,
      }),
    ).toBeNull();
  });
});

describe("computeHealth", () => {
  test("Saldo Sekarat tidak menurunkan status utama", () => {
    // D-15: NCF tepat 20%, runway 1 hari.
    const r = computeHealth({
      openingBalance: 0,
      totalIncome: 1_000_000,
      totalExpense: 800_000,
      expensePrimer: 800_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 200_000,
      dayCount: 4,
    });
    expect(r.healthStatus).toBe("HEALTHY");
    expect(r.isSaldoSekarat).toBe(true);
    expect(r.sekaratReason).toContain("runway");
  });

  test("rasio alokasi dan NCF pada D-01", () => {
    const r = computeHealth({
      openingBalance: 200_000,
      totalIncome: 1_750_000,
      totalExpense: 1_337_000,
      expensePrimer: 463_000,
      expenseSekunder: 215_000,
      expenseTersier: 659_000,
      currentBalance: 613_000,
      dayCount: 14,
    });
    expect(r.healthStatus).toBe("HEALTHY");
    expect(r.isSaldoSekarat).toBe(false);
    expect(r.sekaratReason).toBeNull();
    expect(r.ncfRatio).toBeCloseTo(413_000 / 1_750_000, 6);
    expect(r.ratioTersier).toBeCloseTo(659_000 / 1_337_000, 6);
  });

  test("I = 0: rasio NCF tidak tersedia dan status KRITIS", () => {
    const r = computeHealth({
      openingBalance: 500_000,
      totalIncome: 0,
      totalExpense: 300_000,
      expensePrimer: 300_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 200_000,
      dayCount: 5,
    });
    expect(r.ncfRatio).toBeNull();
    expect(r.healthStatus).toBe("CRITICAL");
  });
});
