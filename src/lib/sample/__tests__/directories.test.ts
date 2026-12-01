import { describe, expect, test } from "bun:test";

import { fixture } from "@/lib/engine/__fixtures__/fixtures";
import {
  roundAllocationPercent,
  roundBurnRate,
  roundNcfPercent,
  roundRunwayDays,
} from "@/lib/engine/rounding";

import { D01_TRANSACTIONS } from "../d01";
import {
  SAMPLE_DIRECTORIES,
  findSampleDirectory,
  latestImportedDirectory,
  listSampleDirectories,
} from "../directories";

// Data contoh FE (K-88): nilai dasar dari engine, sisanya dari Lampiran D.

const d01Directory = SAMPLE_DIRECTORIES.find((d) => d.dataset !== null)!;
const dataset = d01Directory.dataset!;
const a = dataset.analytics;

describe("direktori contoh", () => {
  test("satu berisi D-01 dan satu tanpa data", () => {
    expect(SAMPLE_DIRECTORIES).toHaveLength(2);
    expect(SAMPLE_DIRECTORIES.filter((d) => d.dataset === null)).toHaveLength(
      1,
    );
  });

  test("daftar urut dari yang terbaru diperbarui", () => {
    const list = listSampleDirectories();
    const dates = list.map((d) => d.updatedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  test("Dashboard memilih direktori berisi data yang diimpor terakhir", () => {
    expect(latestImportedDirectory()?.id).toBe(d01Directory.id);
  });

  test("pencarian id", () => {
    expect(findSampleDirectory(d01Directory.id)).toBe(d01Directory);
    expect(findSampleDirectory("tidak-ada")).toBeNull();
  });
});

describe("dataset D-01", () => {
  test("28 transaksi dengan S_0 200.000", () => {
    expect(dataset.openingBalance).toBe(200_000);
    expect(dataset.transactions).toBe(D01_TRANSACTIONS);
    expect(a.rowCount).toBe(28);
  });

  test("nilai dasar sama dengan fixture D-01", () => {
    const e = fixture("D-01").expected;
    expect({
      totalIncome: a.totalIncome,
      totalExpense: a.totalExpense,
      expensePrimer: a.expensePrimer,
      expenseSekunder: a.expenseSekunder,
      expenseTersier: a.expenseTersier,
      currentBalance: a.currentBalance,
      dayCount: a.dayCount,
      activeDayCount: a.activeDayCount,
      runwayStatus: a.runwayStatus,
    }).toEqual({
      totalIncome: e.totalIncome,
      totalExpense: e.totalExpense,
      expensePrimer: e.expensePrimer,
      expenseSekunder: e.expenseSekunder,
      expenseTersier: e.expenseTersier,
      currentBalance: e.currentBalance,
      dayCount: e.dayCount,
      activeDayCount: e.activeDayCount,
      runwayStatus: e.runwayStatus,
    });
    expect(roundBurnRate(a)).toBe(95_500);
    expect(roundRunwayDays(a)).toBe(6.4);
  });

  test("periode 1 sampai 14 November 2026", () => {
    expect([a.periodStart, a.periodEnd]).toEqual(["2026-11-01", "2026-11-14"]);
  });

  test("status, rasio, dan alokasi sesuai Lampiran D", () => {
    expect(a.healthStatus).toBe("HEALTHY");
    expect(roundNcfPercent(a)).toBe(23.6);
    expect(
      [a.expensePrimer, a.expenseSekunder, a.expenseTersier].map((t) =>
        roundAllocationPercent(t, a.totalExpense),
      ),
    ).toEqual([34.6, 16.1, 49.3]);
  });

  test("regresi dan tanggal habis sesuai Lampiran D", () => {
    expect(a.regressionStatus).toBe("DIPREDIKSI");
    expect(a.slopeM).toBeCloseTo(4_885.71, 2);
    expect(a.interceptC).toBeCloseTo(58_857.14, 2);
    expect(a.depletionDate).toBe("2026-11-19");
  });

  test("batas aman sesuai Lampiran D dan AC-02.8", () => {
    expect(dataset.safeLimit).toEqual({
      dailyLimit: 38_312,
      remainingDays: 16,
      burdenedTier: "TERSIER",
    });
  });

  test("pengeluaran harian sesuai Lampiran D dan transaksi D-01", () => {
    expect(dataset.dailyExpenses.map((d) => d.amount)).toEqual([
      120_000, 48_000, 82_000, 40_000, 85_000, 65_000, 90_000, 28_000, 220_000,
      65_000, 150_000, 89_000, 70_000, 185_000,
    ]);
    for (const day of dataset.dailyExpenses) {
      const sum = D01_TRANSACTIONS.filter(
        (r) => r.date === day.date && r.type === "PENGELUARAN",
      ).reduce((total, r) => total + r.amount, 0);
      expect(sum).toBe(day.amount);
    }
  });
});
