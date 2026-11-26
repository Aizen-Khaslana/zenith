import { describe, expect, test } from "bun:test";

import { buildTrendSeries } from "../trend-series";

// Deret grafik tren (PRD 5.4, 7.4): pengeluaran harian, garis regresi hanya
// untuk DIPREDIKSI dan TIDAK_HABIS, proyeksi sampai tanggal habis.

const daily = [
  { date: "2026-11-01", amount: 100 },
  { date: "2026-11-02", amount: 0 },
  { date: "2026-11-03", amount: 300 },
];

describe("buildTrendSeries", () => {
  test("DIPREDIKSI: aktual, regresi, dan proyeksi sampai tanggal habis", () => {
    const series = buildTrendSeries({
      dailyExpenses: daily,
      regressionStatus: "DIPREDIKSI",
      slopeM: 100,
      interceptC: 0,
      depletionDate: "2026-11-05",
    });
    expect(series).toEqual([
      { date: "2026-11-01", actual: 100, trend: 100, projection: null },
      { date: "2026-11-02", actual: 0, trend: 200, projection: null },
      { date: "2026-11-03", actual: 300, trend: 300, projection: 300 },
      { date: "2026-11-04", actual: null, trend: null, projection: 400 },
      { date: "2026-11-05", actual: null, trend: null, projection: 500 },
    ]);
  });

  test("proyeksi tidak negatif (max(0, ...))", () => {
    const series = buildTrendSeries({
      dailyExpenses: daily,
      regressionStatus: "DIPREDIKSI",
      slopeM: -200,
      interceptC: 500,
      depletionDate: "2026-11-05",
    });
    expect(series.map((p) => p.projection)).toEqual([null, null, 0, 0, 0]);
    expect(series.map((p) => p.trend)).toEqual([300, 100, 0, null, null]);
  });

  test("ESTIMASI_RATA_RATA: tanpa garis regresi, sumbu sampai tanggal estimasi", () => {
    const series = buildTrendSeries({
      dailyExpenses: daily,
      regressionStatus: "ESTIMASI_RATA_RATA",
      slopeM: -10,
      interceptC: 200,
      depletionDate: "2026-11-04",
    });
    expect(series).toEqual([
      { date: "2026-11-01", actual: 100, trend: null, projection: null },
      { date: "2026-11-02", actual: 0, trend: null, projection: null },
      { date: "2026-11-03", actual: 300, trend: null, projection: null },
      { date: "2026-11-04", actual: null, trend: null, projection: null },
    ]);
  });

  test("DATA_TIDAK_CUKUP: hanya pengeluaran harian", () => {
    const series = buildTrendSeries({
      dailyExpenses: daily,
      regressionStatus: "DATA_TIDAK_CUKUP",
      slopeM: null,
      interceptC: null,
      depletionDate: null,
    });
    expect(series.map((p) => [p.actual, p.trend, p.projection])).toEqual([
      [100, null, null],
      [0, null, null],
      [300, null, null],
    ]);
  });

  test("TIDAK_HABIS: regresi tanpa proyeksi", () => {
    const series = buildTrendSeries({
      dailyExpenses: daily,
      regressionStatus: "TIDAK_HABIS",
      slopeM: 10,
      interceptC: 0,
      depletionDate: null,
    });
    expect(series.map((p) => p.trend)).toEqual([10, 20, 30]);
    expect(series.every((p) => p.projection === null)).toBe(true);
  });
});
