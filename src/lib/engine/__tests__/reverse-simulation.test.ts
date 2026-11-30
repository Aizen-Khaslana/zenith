import { describe, expect, test } from "bun:test";

import { computeReverseSimulation } from "../reverse-simulation";

describe("computeReverseSimulation (Master Spec 2.D)", () => {
  test("REALISTIS saat surplus harian mencukupi tanpa pemangkasan", () => {
    const r = computeReverseSimulation({
      totalIncome: 1_750_000,
      totalExpense: 1_337_000,
      expenseSekunder: 215_000,
      expenseTersier: 659_000,
      currentBalance: 613_000,
      dayCount: 14,
      targetAmount: 1_500_000,
      targetDays: 60,
    });
    expect(r.verdict).toBe("REALISTIS");
    expect(r.tersierCutPercent).toBe(0);
    expect(r.sekunderCutPercent).toBe(0);
  });

  test("PERLU_HEMAT hanya memangkas TERSIER ketika cukup (0-100%)", () => {
    // g_now = 0, need = 300_000 in 30 days => g_req = 10_000/day
    // tersierDaily = 20_000/day => cukup pangkas 50% tersier, 0% sekunder
    const r = computeReverseSimulation({
      totalIncome: 1_000_000,
      totalExpense: 1_000_000,
      expenseSekunder: 200_000,
      expenseTersier: 200_000,
      currentBalance: 0,
      dayCount: 10,
      targetAmount: 300_000,
      targetDays: 30,
    });
    expect(r.verdict).toBe("PERLU_HEMAT");
    expect(r.primerCutPercent).toBe(0);
    expect(r.tersierCutPercent).toBe(50);
    expect(r.sekunderCutPercent).toBe(0);
  });

  test("PERLU_HEMAT memangkas TERSIER 100% lalu SEKUNDER <= 50%", () => {
    // g_now = 0, need = 250_000 in 10 days => g_req = 25_000/day
    // tersierDaily = 20_000/day (100% = 20_000), sekunderDaily = 20_000/day (50% = 10_000)
    // butuh sisa 5_000/day dari sekunder => 25% sekunder
    const r = computeReverseSimulation({
      totalIncome: 1_000_000,
      totalExpense: 1_000_000,
      expenseSekunder: 200_000,
      expenseTersier: 200_000,
      currentBalance: 0,
      dayCount: 10,
      targetAmount: 250_000,
      targetDays: 10,
    });
    expect(r.verdict).toBe("PERLU_HEMAT");
    expect(r.primerCutPercent).toBe(0);
    expect(r.tersierCutPercent).toBe(100);
    expect(r.sekunderCutPercent).toBe(25);
  });

  test("TIDAK_REALISTIS menghitung minExtendedDays dan extraIncomePerDay", () => {
    // g_now = 0, max cut = 20_000 + 10_000 = 30_000/day
    // need = 600_000 in 10 days => g_req = 60_000/day => shortfall = 30_000/day
    const r = computeReverseSimulation({
      totalIncome: 1_000_000,
      totalExpense: 1_000_000,
      expenseSekunder: 200_000,
      expenseTersier: 200_000,
      currentBalance: 0,
      dayCount: 10,
      targetAmount: 600_000,
      targetDays: 10,
    });
    expect(r.verdict).toBe("TIDAK_REALISTIS");
    expect(r.minExtendedDays).toBe(20);
    expect(r.extraIncomePerDay).toBe(30_000);
    expect(r.extraIncomeTotal).toBe(300_000);
  });
});
