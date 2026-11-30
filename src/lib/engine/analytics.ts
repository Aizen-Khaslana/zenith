// Orkestrator engine analitik utama (PRD Bagian 7 & Master Spec Bagian 2).
// Menggabungkan basics, regression, dan health menjadi EngineResult utuh.

import { computeBasics } from "./basics";
import { computeHealth } from "./health";
import { computeRegression } from "./regression";
import type { EngineInput, EngineResult } from "./types";

export function analyzeDataset(input: EngineInput): EngineResult {
  const basics = computeBasics(input);
  const regression = computeRegression({
    transactions: input.transactions,
    periodStart: basics.periodStart,
    periodEnd: basics.periodEnd,
    dayCount: basics.dayCount,
    activeDayCount: basics.activeDayCount,
    currentBalance: basics.currentBalance,
  });
  const health = computeHealth({
    openingBalance: input.openingBalance,
    totalIncome: basics.totalIncome,
    totalExpense: basics.totalExpense,
    expensePrimer: basics.expensePrimer,
    expenseSekunder: basics.expenseSekunder,
    expenseTersier: basics.expenseTersier,
    currentBalance: basics.currentBalance,
    runwayDays: basics.runwayDays,
  });

  return {
    ...basics,
    ...health,
    ...regression,
  };
}
