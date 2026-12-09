// Kalkulator Reverse Simulation (Master Spec 2.D).
// Primer dikunci 0%; pemangkasan diprioritaskan ke Tersier (0-100%) lalu
// Sekunder (0-50%). Fungsi murni tanpa DB atau UI.

import type { SimulationVerdict } from "@/lib/domain/enums";
import {
  MAX_PRIMER_CUT_PERCENT,
  MAX_SEKUNDER_CUT_PERCENT,
  MAX_TERSIER_CUT_PERCENT,
} from "./constants";

export type ReverseSimulationInput = {
  totalIncome: number;
  totalExpense: number;
  expenseSekunder: number;
  expenseTersier: number;
  currentBalance: number;
  dayCount: number;
  targetAmount: number;
  targetDays: number;
};

export type ReverseSimulationResult = {
  verdict: SimulationVerdict;
  need: number;
  /** Kebutuhan tabungan harian g_req = need / targetDays */
  requiredDailySaving: number;
  /** Laju tabungan harian saat ini g_now = (I - E) / N_hari */
  currentDailySaving: number;
  /** Selisih harian delta_g = max(0, g_req - g_now) */
  dailyGap: number;
  /** Persentase pemangkasan yang direkomendasikan */
  primerCutPercent: number;
  tersierCutPercent: number;
  sekunderCutPercent: number;
  /** Rupiah penghematan per hari per kategori */
  tersierCutPerDay: number;
  sekunderCutPerDay: number;
  /** Opsi alternatif bila TIDAK_REALISTIS */
  minExtendedDays: number | null;
  extraIncomePerDay: number;
  extraIncomeTotal: number;
};

export function computeReverseSimulation(
  input: ReverseSimulationInput,
): ReverseSimulationResult {
  const {
    totalIncome,
    totalExpense,
    expenseSekunder,
    expenseTersier,
    currentBalance,
    dayCount,
    targetAmount,
    targetDays,
  } = input;

  if (dayCount <= 0 || targetDays <= 0 || targetAmount <= 0) {
    throw new RangeError("Parameter simulasi harus positif");
  }

  const need = Math.max(0, targetAmount - Math.max(0, currentBalance));
  const requiredDailySaving = need / targetDays;
  const currentDailySaving = (totalIncome - totalExpense) / dayCount;
  const dailyGap = Math.max(0, requiredDailySaving - currentDailySaving);

  if (need === 0 || dailyGap <= 0) {
    return {
      verdict: "REALISTIS",
      need,
      requiredDailySaving,
      currentDailySaving,
      dailyGap: 0,
      primerCutPercent: MAX_PRIMER_CUT_PERCENT,
      tersierCutPercent: 0,
      sekunderCutPercent: 0,
      tersierCutPerDay: 0,
      sekunderCutPerDay: 0,
      minExtendedDays: targetDays,
      extraIncomePerDay: 0,
      extraIncomeTotal: 0,
    };
  }

  const tersierDaily = expenseTersier / dayCount;
  const tersierMaxCut = (tersierDaily * MAX_TERSIER_CUT_PERCENT) / 100;
  const sekunderDaily = expenseSekunder / dayCount;
  const sekunderMaxCut = (sekunderDaily * MAX_SEKUNDER_CUT_PERCENT) / 100;

  if (tersierMaxCut >= dailyGap) {
    const tersierCutPercent =
      tersierDaily > 0
        ? Math.min(100, Math.ceil((dailyGap / tersierDaily) * 100))
        : 0;
    return {
      verdict: "PERLU_HEMAT",
      need,
      requiredDailySaving,
      currentDailySaving,
      dailyGap,
      primerCutPercent: MAX_PRIMER_CUT_PERCENT,
      tersierCutPercent,
      sekunderCutPercent: 0,
      tersierCutPerDay: Math.ceil(dailyGap),
      sekunderCutPerDay: 0,
      minExtendedDays: targetDays,
      extraIncomePerDay: 0,
      extraIncomeTotal: 0,
    };
  }

  const remainingAfterTersier = dailyGap - tersierMaxCut;
  if (sekunderMaxCut >= remainingAfterTersier) {
    const sekunderCutPercent =
      sekunderDaily > 0
        ? Math.min(
            MAX_SEKUNDER_CUT_PERCENT,
            Math.ceil((remainingAfterTersier / sekunderDaily) * 100),
          )
        : 0;
    return {
      verdict: "PERLU_HEMAT",
      need,
      requiredDailySaving,
      currentDailySaving,
      dailyGap,
      primerCutPercent: MAX_PRIMER_CUT_PERCENT,
      tersierCutPercent: MAX_TERSIER_CUT_PERCENT,
      sekunderCutPercent,
      tersierCutPerDay: Math.ceil(tersierMaxCut),
      sekunderCutPerDay: Math.ceil(remainingAfterTersier),
      minExtendedDays: targetDays,
      extraIncomePerDay: 0,
      extraIncomeTotal: 0,
    };
  }

  // TIDAK_REALISTIS: butuh perpanjangan durasi atau tambahan pemasukan
  const maxDailySaving = currentDailySaving + tersierMaxCut + sekunderMaxCut;
  const minExtendedDays =
    maxDailySaving > 0 ? Math.ceil(need / maxDailySaving) : null;
  const shortfallPerDay = dailyGap - (tersierMaxCut + sekunderMaxCut);

  return {
    verdict: "TIDAK_REALISTIS",
    need,
    requiredDailySaving,
    currentDailySaving,
    dailyGap,
    primerCutPercent: MAX_PRIMER_CUT_PERCENT,
    tersierCutPercent: tersierDaily > 0 ? MAX_TERSIER_CUT_PERCENT : 0,
    sekunderCutPercent: sekunderDaily > 0 ? MAX_SEKUNDER_CUT_PERCENT : 0,
    tersierCutPerDay: Math.ceil(tersierMaxCut),
    sekunderCutPerDay: Math.ceil(sekunderMaxCut),
    minExtendedDays,
    extraIncomePerDay: Math.ceil(shortfallPerDay),
    extraIncomeTotal: Math.ceil(shortfallPerDay * targetDays),
  };
}
