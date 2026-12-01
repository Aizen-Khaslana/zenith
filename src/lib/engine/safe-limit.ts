// Perhitungan batas aman harian (B_safe) dan kategori terbebani (FR-07a, PRD 7.6).
// Fungsi murni.

import { daysInMonth, parseIsoDate } from "@/lib/date/calendar";
import type { ExpenseTier } from "@/lib/domain/enums";

import type { SafeLimit } from "./types";

export type SafeLimitInput = {
  periodEnd: string;
  currentBalance: number;
  totalExpense: number;
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
};

export function computeSafeLimit({
  periodEnd,
  currentBalance,
  totalExpense,
  expensePrimer,
  expenseSekunder,
  expenseTersier,
}: SafeLimitInput): SafeLimit {
  const { year, month, day } = parseIsoDate(periodEnd);
  const remainingDays = Math.max(0, daysInMonth(year, month) - day);

  const dailyLimit =
    currentBalance > 0 && remainingDays > 0
      ? Math.floor(currentBalance / remainingDays)
      : null;

  let burdenedTier: ExpenseTier | null = null;
  if (totalExpense > 0) {
    const tiers: readonly [ExpenseTier, number][] = [
      ["PRIMER", expensePrimer],
      ["SEKUNDER", expenseSekunder],
      ["TERSIER", expenseTersier],
    ];
    let best = tiers[0]!;
    for (const entry of tiers) {
      if (entry[1] > best[1]) best = entry;
    }
    burdenedTier = best[0];
  }

  return { dailyLimit, remainingDays, burdenedTier };
}
