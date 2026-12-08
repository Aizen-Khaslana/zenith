// Perhitungan batas aman harian (B_safe) dan kategori terbebani (FR-07a, PRD 7.6).
// Fungsi murni.

import { MIN_REMAINING_DAYS } from "@/lib/config/constants";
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

/** Urutan prioritas saat rasio seri: jenis yang lebih mudah dipangkas dahulu (PRD 7.6). */
export const TIE_BREAK_TIER_ORDER: readonly ExpenseTier[] = [
  "TERSIER",
  "SEKUNDER",
  "PRIMER",
];

/**
 * H_sisa (PRD 7.6, isu 5): hari dari D_max sampai akhir bulan D_max, tidak
 * termasuk D_max. Bila kurang dari MIN_REMAINING_DAYS (termasuk 0), ditambah
 * jumlah hari pada bulan kalender berikutnya.
 */
export function computeRemainingDays(periodEnd: string): number {
  const { year, month, day } = parseIsoDate(periodEnd);
  const remaining = daysInMonth(year, month) - day;
  if (remaining >= MIN_REMAINING_DAYS) return remaining;
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  return remaining + daysInMonth(nextYear, nextMonth);
}

/** Jenis dengan nominal tertinggi. Seri: Tersier, lalu Sekunder, lalu Primer. */
export function heaviestTier(
  totals: Readonly<Record<ExpenseTier, number>>,
): ExpenseTier {
  let best = TIE_BREAK_TIER_ORDER[0]!;
  for (const tier of TIE_BREAK_TIER_ORDER) {
    if (totals[tier] > totals[best]) best = tier;
  }
  return best;
}

export function computeSafeLimit({
  periodEnd,
  currentBalance,
  totalExpense,
  expensePrimer,
  expenseSekunder,
  expenseTersier,
}: SafeLimitInput): SafeLimit {
  const remainingDays = computeRemainingDays(periodEnd);
  const dailyLimit =
    currentBalance > 0 ? Math.floor(currentBalance / remainingDays) : null;

  const burdenedTier =
    totalExpense > 0
      ? heaviestTier({
          PRIMER: expensePrimer,
          SEKUNDER: expenseSekunder,
          TERSIER: expenseTersier,
        })
      : null;

  return { dailyLimit, remainingDays, burdenedTier };
}
