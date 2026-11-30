import { describe, expect, test } from "bun:test";

import { D01_OPENING_BALANCE, D01_TRANSACTIONS } from "@/lib/sample/d01";

import { computeBasics } from "../basics";
import { computeRegression } from "../regression";

describe("computeRegression", () => {
  test("D-01 menghasilkan slope, intercept, dan depletionDate sesuai Lampiran D", () => {
    const basics = computeBasics({
      openingBalance: D01_OPENING_BALANCE,
      transactions: D01_TRANSACTIONS,
    });
    const reg = computeRegression({
      transactions: D01_TRANSACTIONS,
      periodStart: basics.periodStart,
      periodEnd: basics.periodEnd,
      dayCount: basics.dayCount,
      activeDayCount: basics.activeDayCount,
      currentBalance: basics.currentBalance,
    });

    expect(reg.regressionStatus).toBe("DIPREDIKSI");
    expect(reg.slopeM).toBeCloseTo(4_885.71, 2);
    expect(reg.interceptC).toBeCloseTo(58_857.14, 2);
    expect(reg.depletionDate).toBe("2026-11-19");
  });

  test("DATA_TIDAK_CUKUP saat hari pengeluaran unik < 3", () => {
    const reg = computeRegression({
      transactions: [
        { date: "2026-11-01", amount: 10_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
        { date: "2026-11-02", amount: 20_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
      ],
      periodStart: "2026-11-01",
      periodEnd: "2026-11-02",
      dayCount: 2,
      activeDayCount: 2,
      currentBalance: 500_000,
    });
    expect(reg).toEqual({
      regressionStatus: "DATA_TIDAK_CUKUP",
      slopeM: null,
      interceptC: null,
      depletionDate: null,
    });
  });

  test("SUDAH_HABIS saat currentBalance <= 0 dan activeDayCount >= 3", () => {
    const reg = computeRegression({
      transactions: [
        { date: "2026-11-01", amount: 10_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
        { date: "2026-11-02", amount: 20_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
        { date: "2026-11-03", amount: 30_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
      ],
      periodStart: "2026-11-01",
      periodEnd: "2026-11-03",
      dayCount: 3,
      activeDayCount: 3,
      currentBalance: 0,
    });
    expect(reg.regressionStatus).toBe("SUDAH_HABIS");
    expect(reg.depletionDate).toBeNull();
    expect(reg.slopeM).not.toBeNull();
  });

  test("TIDAK_HABIS saat saldo sangat besar melampaui horizon 365 hari", () => {
    const reg = computeRegression({
      transactions: [
        { date: "2026-11-01", amount: 10_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
        { date: "2026-11-02", amount: 10_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
        { date: "2026-11-03", amount: 10_000, type: "PENGELUARAN", expense_tier: "PRIMER" },
      ],
      periodStart: "2026-11-01",
      periodEnd: "2026-11-03",
      dayCount: 3,
      activeDayCount: 3,
      currentBalance: 100_000_000,
    });
    expect(reg.regressionStatus).toBe("TIDAK_HABIS");
    expect(reg.depletionDate).toBeNull();
  });
});
