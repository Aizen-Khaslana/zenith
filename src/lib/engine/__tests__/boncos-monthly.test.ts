import { describe, expect, test } from "bun:test";

import { D01_TRANSACTIONS } from "@/lib/sample/d01";

import { computeMonthlyRecap, detectBoncos } from "../boncos";
import type { TransactionWithLabel } from "../boncos";

describe("computeMonthlyRecap & detectBoncos", () => {
  test("D-01: rekapitulasi bulanan dan deteksi boncos", () => {
    const recap = computeMonthlyRecap(D01_TRANSACTIONS);
    expect(recap).toHaveLength(1);
    expect(recap[0]).toEqual({
      month: "2026-11",
      totalIncome: 1_750_000,
      internalIncome: 1_750_000,
      externalIncome: 0,
      totalExpense: 1_337_000,
      expensePrimer: 463_000,
      expenseSekunder: 215_000,
      expenseTersier: 659_000,
      netDiff: 413_000,
      largestExpense: {
        label: "Belanja baju online",
        amount: 190_000,
        date: "2026-11-09",
        expenseTier: "TERSIER",
      },
      smallestExpense: {
        label: "Fotokopi modul",
        amount: 15_000,
        date: "2026-11-04",
        expenseTier: "SEKUNDER",
      },
    });

    const boncos = detectBoncos(D01_TRANSACTIONS);
    expect(boncos.topTier?.tier).toBe("TERSIER");
    expect(boncos.topTier?.total).toBe(659_000);
    expect(boncos.topItem?.label).toBe("Nongkrong kafe");
    expect(boncos.topItem?.total).toBe(355_000);
    expect(boncos.topItem?.count).toBe(3);
  });

  test("memisahkan pemasukan INTERNAL vs EKSTERNAL dan lintas bulan", () => {
    const rows: TransactionWithLabel[] = [
      {
        date: "2026-10-15",
        label: "Uang saku",
        amount: 1_000_000,
        type: "PEMASUKAN",
        expense_tier: null,
        income_source: "INTERNAL",
      },
      {
        date: "2026-10-20",
        label: "Honor asisten",
        amount: 300_000,
        type: "PEMASUKAN",
        expense_tier: null,
        income_source: "EKSTERNAL",
      },
      {
        date: "2026-11-01",
        label: "Kopi",
        amount: 50_000,
        type: "PENGELUARAN",
        expense_tier: "TERSIER",
      },
    ];
    const recap = computeMonthlyRecap(rows);
    expect(recap.map((m) => m.month)).toEqual(["2026-10", "2026-11"]);
    expect(recap[0]?.internalIncome).toBe(1_000_000);
    expect(recap[0]?.externalIncome).toBe(300_000);
    expect(recap[1]?.totalExpense).toBe(50_000);
  });
  test("kategori boncos seri memilih Tersier lebih dahulu (PRD 7.6)", () => {
    const rows: TransactionWithLabel[] = [
      {
        date: "2026-11-01",
        label: "Kos",
        amount: 100_000,
        type: "PENGELUARAN",
        expense_tier: "PRIMER",
      },
      {
        date: "2026-11-01",
        label: "Kafe",
        amount: 100_000,
        type: "PENGELUARAN",
        expense_tier: "TERSIER",
      },
    ];
    expect(detectBoncos(rows).topTier?.tier).toBe("TERSIER");
  });
});
