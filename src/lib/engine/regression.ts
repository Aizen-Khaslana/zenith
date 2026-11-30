// Regresi linier pengeluaran harian dan prediksi tanggal habis saldo (FR-05).
// Menggunakan simple-statistics. Fungsi murni tanpa jam sistem atau DB.

import { linearRegression } from "simple-statistics";

import { HORIZON_DAYS, MIN_EXPENSE_DAYS } from "@/lib/config/constants";
import { addDays, diffDays } from "@/lib/date/calendar";
import type { RegressionStatus } from "@/lib/domain/enums";

import type { BatchAnalytics, EngineTransaction } from "./types";

export type DailyExpensePoint = {
  t: number;
  date: string;
  amount: number;
};

export type RegressionInput = {
  transactions: readonly EngineTransaction[];
  periodStart: string;
  periodEnd: string;
  dayCount: number;
  activeDayCount: number;
  currentBalance: number;
};

export type RegressionResult = Pick<
  BatchAnalytics,
  "regressionStatus" | "slopeM" | "interceptC" | "depletionDate"
>;

/** Membangun deret pengeluaran harian y_t untuk t = 1..N_hari (hari kosong = 0). */
export function buildDailyExpenseSeries(
  transactions: readonly EngineTransaction[],
  periodStart: string,
  dayCount: number,
): DailyExpensePoint[] {
  const byDay = new Array<number>(dayCount).fill(0);
  for (const row of transactions) {
    if (row.type !== "PENGELUARAN") continue;
    const idx = diffDays(row.date, periodStart);
    if (idx >= 0 && idx < dayCount) {
      byDay[idx] = (byDay[idx] ?? 0) + row.amount;
    }
  }
  return byDay.map((amount, idx) => ({
    t: idx + 1,
    date: addDays(periodStart, idx),
    amount,
  }));
}

export function computeRegression({
  transactions,
  periodStart,
  periodEnd,
  dayCount,
  activeDayCount,
  currentBalance,
}: RegressionInput): RegressionResult {
  if (activeDayCount < MIN_EXPENSE_DAYS) {
    return {
      regressionStatus: "DATA_TIDAK_CUKUP",
      slopeM: null,
      interceptC: null,
      depletionDate: null,
    };
  }

  const series = buildDailyExpenseSeries(transactions, periodStart, dayCount);
  const pairs: [number, number][] = series.map((p) => [p.t, p.amount]);
  const { m: slopeM, b: interceptC } = linearRegression(pairs);

  if (currentBalance <= 0) {
    return {
      regressionStatus: "SUDAH_HABIS",
      slopeM,
      interceptC,
      depletionDate: null,
    };
  }

  let accumulated = 0;
  let depletionStatus: RegressionStatus = "TIDAK_HABIS";
  let depletionDate: string | null = null;

  for (let n = 1; n <= HORIZON_DAYS; n++) {
    const t = dayCount + n;
    const projected = Math.max(0, slopeM * t + interceptC);
    accumulated += projected;
    if (accumulated >= currentBalance) {
      depletionStatus = "DIPREDIKSI";
      depletionDate = addDays(periodEnd, n);
      break;
    }
  }

  return {
    regressionStatus: depletionStatus,
    slopeM,
    interceptC,
    depletionDate,
  };
}
