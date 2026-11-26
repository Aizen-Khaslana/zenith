// Peringatan non-blokir W-01 dan W-02 (PRD 7.5). Dievaluasi saat dibaca dengan
// tanggal hari ini (Asia/Jakarta) sebagai parameter. Fungsi murni.

import { SHORT_PERIOD_DAYS, STALE_DAYS } from "@/lib/config/constants";
import { diffDays, isValidIsoDate } from "@/lib/date/calendar";

import type { BatchDerived } from "./types";

export type BasicWarning =
  { code: "W-01"; dMax: string } | { code: "W-02"; dayCount: number };

export type BasicWarningInput = Pick<BatchDerived, "periodEnd" | "dayCount"> & {
  /** YYYY-MM-DD pada zona Asia/Jakarta (jakartaToday). */
  today: string;
};

/** Peringatan dasar, berurutan W-01 lalu W-02. */
export function basicWarnings({
  periodEnd,
  dayCount,
  today,
}: BasicWarningInput): BasicWarning[] {
  if (!isValidIsoDate(today)) {
    throw new RangeError(`Tanggal hari ini tidak valid: "${today}"`);
  }
  const warnings: BasicWarning[] = [];
  if (diffDays(today, periodEnd) > STALE_DAYS) {
    warnings.push({ code: "W-01", dMax: periodEnd });
  }
  if (dayCount < SHORT_PERIOD_DAYS) {
    warnings.push({ code: "W-02", dayCount });
  }
  return warnings;
}
