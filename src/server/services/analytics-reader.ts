// Hitung ulang saat dibaca (PRD 7.9). Bila engine_version batch berbeda dari
// ENGINE_VERSION, analitik dihitung ulang dari transaksi tersimpan untuk
// tampilan saja. Hasilnya tidak ditulis ke database.

import { ENGINE_VERSION } from "@/lib/config/constants";
import { analyzeDataset } from "@/lib/engine/analytics";
import type { EngineTransaction } from "@/lib/engine/types";
import type {
  batchAnalytics,
  importBatches,
  transactions as transactionsTable,
} from "@/server/db/schema";

export type BatchRow = typeof importBatches.$inferSelect;
export type AnalyticsRow = typeof batchAnalytics.$inferSelect;
export type TransactionRow = typeof transactionsTable.$inferSelect;

export function isStaleBatch(batch: Pick<BatchRow, "engineVersion">): boolean {
  return batch.engineVersion !== ENGINE_VERSION;
}

export function toEngineTransactions(
  rows: readonly TransactionRow[],
): (EngineTransaction & { label: string })[] {
  return rows.map((t) => ({
    date: t.trxDate,
    label: t.label,
    amount: t.amount,
    type: t.type,
    expense_tier: t.expenseTier,
    income_source: t.incomeSource,
  }));
}

/**
 * Analitik yang berlaku untuk dibaca: baris tersimpan bila versinya sama,
 * selain itu hasil engine saat ini dari transaksi (tanpa menulis ke database).
 */
export function resolveAnalytics(
  batch: BatchRow,
  stored: AnalyticsRow | null,
  rows: readonly TransactionRow[],
): AnalyticsRow | null {
  if (stored && !isStaleBatch(batch)) return stored;
  if (rows.length === 0) return stored;
  const r = analyzeDataset({
    openingBalance: batch.openingBalance,
    transactions: toEngineTransactions(rows),
  });
  return {
    batchId: batch.id,
    totalIncome: r.totalIncome,
    totalExpense: r.totalExpense,
    expensePrimer: r.expensePrimer,
    expenseSekunder: r.expenseSekunder,
    expenseTersier: r.expenseTersier,
    currentBalance: r.currentBalance,
    ncfRatio: r.ncfRatio,
    healthStatus: r.healthStatus,
    ratioPrimer: r.ratioPrimer,
    ratioSekunder: r.ratioSekunder,
    ratioTersier: r.ratioTersier,
    burnRate: r.burnRate,
    runwayStatus: r.runwayStatus,
    runwayDays: r.runwayDays,
    regressionStatus: r.regressionStatus,
    slopeM: r.slopeM,
    interceptC: r.interceptC,
    depletionDate: r.depletionDate,
    isSaldoSekarat: r.isSaldoSekarat,
    sekaratReason: r.sekaratReason,
  };
}
