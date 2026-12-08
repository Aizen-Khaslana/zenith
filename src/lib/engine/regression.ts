// Regresi linier pengeluaran harian dan prediksi tanggal habis saldo (FR-05).
// Menggunakan simple-statistics. Fungsi murni tanpa jam sistem atau DB.

import { linearRegression } from "simple-statistics";

import { HORIZON_DAYS, MIN_EXPENSE_DAYS } from "@/lib/config/constants";
import { addDays, diffDays } from "@/lib/date/calendar";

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

/**
 * ceil(a / b) untuk bilangan bulat a ≥ 0 dan b > 0 (keduanya di bawah 2^53).
 * Hasil bagi float dikoreksi dengan perkalian bilangan bulat yang eksak.
 */
function ceilDiv(a: number, b: number): number {
  let q = Math.floor(a / b);
  if (q * b > a) q -= 1;
  if ((q + 1) * b <= a) q += 1;
  return q * b === a ? q : q + 1;
}

/**
 * Status regresi dan tanggal habis, dievaluasi berurutan (PRD 7.4):
 * 1. S_now ≤ 0: SUDAH_HABIS tanpa tanggal.
 * 2. Hari pengeluaran unik < MIN_EXPENSE_DAYS: DATA_TIDAK_CUKUP, m dan c NULL.
 * 3. m ≤ 0 dan ceil(R) ≤ HORIZON_DAYS: ESTIMASI_RATA_RATA, D_max + ceil(R).
 * 4. m ≤ 0 dan ceil(R) > HORIZON_DAYS: TIDAK_HABIS.
 * 5. Ada n ≤ HORIZON_DAYS dengan Σ proyeksi ≥ S_now: DIPREDIKSI, D_max + n.
 * 6. Selain itu: TIDAK_HABIS.
 */
export function computeRegression({
  transactions,
  periodStart,
  periodEnd,
  dayCount,
  activeDayCount,
  currentBalance,
}: RegressionInput): RegressionResult {
  const enoughData = activeDayCount >= MIN_EXPENSE_DAYS;
  const series = enoughData
    ? buildDailyExpenseSeries(transactions, periodStart, dayCount)
    : [];
  const line = enoughData
    ? linearRegression(series.map((p): [number, number] => [p.t, p.amount]))
    : null;
  const slopeM = line ? line.m : null;
  const interceptC = line ? line.b : null;

  if (currentBalance <= 0) {
    return {
      regressionStatus: "SUDAH_HABIS",
      slopeM,
      interceptC,
      depletionDate: null,
    };
  }

  if (!line) {
    return {
      regressionStatus: "DATA_TIDAK_CUKUP",
      slopeM: null,
      interceptC: null,
      depletionDate: null,
    };
  }

  if (line.m <= 0) {
    // R = S_now / B dengan B = E / N_hari, sehingga ceil(R) = ceil(S_now × N / E).
    // E > 0 karena ada minimal MIN_EXPENSE_DAYS hari pengeluaran.
    const totalExpense = series.reduce((sum, p) => sum + p.amount, 0);
    const runwayCeil = ceilDiv(currentBalance * dayCount, totalExpense);
    return runwayCeil <= HORIZON_DAYS
      ? {
          regressionStatus: "ESTIMASI_RATA_RATA",
          slopeM: line.m,
          interceptC: line.b,
          depletionDate: addDays(periodEnd, runwayCeil),
        }
      : {
          regressionStatus: "TIDAK_HABIS",
          slopeM: line.m,
          interceptC: line.b,
          depletionDate: null,
        };
  }

  let accumulated = 0;
  for (let n = 1; n <= HORIZON_DAYS; n++) {
    accumulated += Math.max(0, line.m * (dayCount + n) + line.b);
    if (accumulated >= currentBalance) {
      return {
        regressionStatus: "DIPREDIKSI",
        slopeM: line.m,
        interceptC: line.b,
        depletionDate: addDays(periodEnd, n),
      };
    }
  }

  return {
    regressionStatus: "TIDAK_HABIS",
    slopeM: line.m,
    interceptC: line.b,
    depletionDate: null,
  };
}
