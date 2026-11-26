// Perhitungan dasar engine (PRD 7.1 dan 7.3). Fungsi murni: tanpa jam sistem,
// database, atau jaringan. Besaran riil dikembalikan tanpa pembulatan (7.8).

import { diffDays } from "@/lib/date/calendar";

import type {
  BatchAnalytics,
  BatchDerived,
  EngineInput,
  EngineTransaction,
} from "./types";

export type BasicsResult = Pick<
  BatchAnalytics,
  | "totalIncome"
  | "totalExpense"
  | "expensePrimer"
  | "expenseSekunder"
  | "expenseTersier"
  | "currentBalance"
  | "burnRate"
  | "runwayStatus"
  | "runwayDays"
> &
  BatchDerived;

type Runway = Pick<BatchAnalytics, "runwayStatus" | "runwayDays">;

/** Urutan evaluasi runway Bagian 7.3. */
function runwayOf(
  currentBalance: number,
  totalExpense: number,
  dayCount: number,
): Runway {
  if (currentBalance <= 0) return { runwayStatus: "HABIS", runwayDays: 0 };
  if (totalExpense === 0) {
    return { runwayStatus: "TIDAK_TERHINGGA", runwayDays: null };
  }
  // R = S_now / B dengan B = E / N_hari, ditulis S_now × N_hari / E.
  return {
    runwayStatus: "NORMAL",
    runwayDays: (currentBalance * dayCount) / totalExpense,
  };
}

export function computeBasics({
  openingBalance,
  transactions,
}: EngineInput): BasicsResult {
  const first: EngineTransaction | undefined = transactions[0];
  if (!first) throw new RangeError("Dataset tanpa transaksi (F-05)");

  let totalIncome = 0;
  let expensePrimer = 0;
  let expenseSekunder = 0;
  let expenseTersier = 0;
  let periodStart = first.date;
  let periodEnd = first.date;
  const expenseDates = new Set<string>();

  for (const row of transactions) {
    if (row.date < periodStart) periodStart = row.date;
    if (row.date > periodEnd) periodEnd = row.date;

    if (row.type === "PEMASUKAN") {
      totalIncome += row.amount;
      continue;
    }
    expenseDates.add(row.date);
    if (row.expense_tier === "PRIMER") expensePrimer += row.amount;
    else if (row.expense_tier === "SEKUNDER") expenseSekunder += row.amount;
    else if (row.expense_tier === "TERSIER") expenseTersier += row.amount;
    else throw new RangeError(`Pengeluaran tanpa jenis pada ${row.date}`);
  }

  const totalExpense = expensePrimer + expenseSekunder + expenseTersier;
  const currentBalance = openingBalance + totalIncome - totalExpense;
  const dayCount = diffDays(periodEnd, periodStart) + 1;

  return {
    totalIncome,
    totalExpense,
    expensePrimer,
    expenseSekunder,
    expenseTersier,
    currentBalance,
    burnRate: totalExpense / dayCount,
    ...runwayOf(currentBalance, totalExpense, dayCount),
    rowCount: transactions.length,
    periodStart,
    periodEnd,
    dayCount,
    activeDayCount: expenseDates.size,
  };
}
