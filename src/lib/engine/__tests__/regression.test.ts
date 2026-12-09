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
        {
          date: "2026-11-01",
          amount: 10_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
        {
          date: "2026-11-02",
          amount: 20_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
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
        {
          date: "2026-11-01",
          amount: 10_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
        {
          date: "2026-11-02",
          amount: 20_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
        {
          date: "2026-11-03",
          amount: 30_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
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
        {
          date: "2026-11-01",
          amount: 10_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
        {
          date: "2026-11-02",
          amount: 10_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
        {
          date: "2026-11-03",
          amount: 10_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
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
  // Tiga hari pengeluaran konstan 100 (m = 0, E = 300, N = 3), sehingga
  // ceil(R) = ceil(S_now / 100). Batas estimasi rata-rata 365 hari (K-41).
  const flat = (currentBalance: number) =>
    computeRegression({
      transactions: [1, 2, 3].map((d) => ({
        date: `2026-11-0${d}`,
        amount: 100,
        type: "PENGELUARAN" as const,
        expense_tier: "PRIMER" as const,
      })),
      periodStart: "2026-11-01",
      periodEnd: "2026-11-03",
      dayCount: 3,
      activeDayCount: 3,
      currentBalance,
    });

  test("m <= 0 dengan ceil(R) = 365 menghasilkan ESTIMASI_RATA_RATA", () => {
    const reg = flat(36_500);
    expect(reg.slopeM).toBe(0);
    expect(reg.regressionStatus).toBe("ESTIMASI_RATA_RATA");
    expect(reg.depletionDate).toBe("2027-11-03");
  });

  test("m <= 0 dengan ceil(R) = 366 menghasilkan TIDAK_HABIS", () => {
    const reg = flat(36_501);
    expect(reg.regressionStatus).toBe("TIDAK_HABIS");
    expect(reg.depletionDate).toBeNull();
  });

  test("SUDAH_HABIS dinilai sebelum DATA_TIDAK_CUKUP (PRD 7.4)", () => {
    const reg = computeRegression({
      transactions: [
        {
          date: "2026-11-01",
          amount: 10_000,
          type: "PENGELUARAN",
          expense_tier: "PRIMER",
        },
      ],
      periodStart: "2026-11-01",
      periodEnd: "2026-11-01",
      dayCount: 1,
      activeDayCount: 1,
      currentBalance: -10_000,
    });
    expect(reg).toEqual({
      regressionStatus: "SUDAH_HABIS",
      slopeM: null,
      interceptC: null,
      depletionDate: null,
    });
  });
});
