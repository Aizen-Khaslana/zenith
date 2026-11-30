// Rekapitulasi Bulanan (YYYY-MM) dan Detektor "Boncos" (Master Spec 2.C).
// Fungsi murni dan deterministik.

import type { ExpenseTier, IncomeSource } from "@/lib/domain/enums";

import type { EngineTransaction } from "./types";

export type TransactionWithLabel = EngineTransaction & {
  label: string;
};

export type LargestExpense = {
  label: string;
  amount: number;
  date: string;
  expenseTier: ExpenseTier;
};

export type MonthlyRecapItem = {
  /** YYYY-MM */
  month: string;
  totalIncome: number;
  internalIncome: number;
  externalIncome: number;
  totalExpense: number;
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
  netDiff: number;
  largestExpense: LargestExpense | null;
  smallestExpense: LargestExpense | null;
};

export type BoncosTierSummary = {
  tier: ExpenseTier;
  total: number;
  ratio: number;
};

export type BoncosItemSummary = {
  label: string;
  tier: ExpenseTier;
  total: number;
  count: number;
};

export type BoncosReport = {
  totalExpense: number;
  topTier: BoncosTierSummary | null;
  topItem: BoncosItemSummary | null;
  topItems: BoncosItemSummary[];
};

/** Agregasi rekapitulasi bulanan per YYYY-MM, urut kronologis. */
export function computeMonthlyRecap(
  transactions: readonly TransactionWithLabel[],
): MonthlyRecapItem[] {
  const map = new Map<string, MonthlyRecapItem>();

  for (const row of transactions) {
    const month = row.date.slice(0, 7);
    let item = map.get(month);
    if (!item) {
      item = {
        month,
        totalIncome: 0,
        internalIncome: 0,
        externalIncome: 0,
        totalExpense: 0,
        expensePrimer: 0,
        expenseSekunder: 0,
        expenseTersier: 0,
        netDiff: 0,
        largestExpense: null,
        smallestExpense: null,
      };
      map.set(month, item);
    }

    if (row.type === "PEMASUKAN") {
      item.totalIncome += row.amount;
      const src: IncomeSource = row.income_source ?? "INTERNAL";
      if (src === "INTERNAL") item.internalIncome += row.amount;
      else item.externalIncome += row.amount;
    } else if (row.expense_tier) {
      item.totalExpense += row.amount;
      if (row.expense_tier === "PRIMER") item.expensePrimer += row.amount;
      else if (row.expense_tier === "SEKUNDER")
        item.expenseSekunder += row.amount;
      else item.expenseTersier += row.amount;

      if (
        item.largestExpense === null ||
        row.amount > item.largestExpense.amount
      ) {
        item.largestExpense = {
          label: row.label,
          amount: row.amount,
          date: row.date,
          expenseTier: row.expense_tier,
        };
      }
      if (
        item.smallestExpense === null ||
        row.amount < item.smallestExpense.amount
      ) {
        item.smallestExpense = {
          label: row.label,
          amount: row.amount,
          date: row.date,
          expenseTier: row.expense_tier,
        };
      }
    }
    item.netDiff = item.totalIncome - item.totalExpense;
  }

  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * Mengelompokkan pengeluaran berdasarkan kategori (expense_tier) dan label
 * transaksi serupa (case-insensitive) untuk menemukan sumber boncos terbesar.
 */
export function detectBoncos(
  transactions: readonly TransactionWithLabel[],
  topN = 5,
): BoncosReport {
  let totalExpense = 0;
  const tierTotals: Record<ExpenseTier, number> = {
    PRIMER: 0,
    SEKUNDER: 0,
    TERSIER: 0,
  };
  const itemMap = new Map<
    string,
    { label: string; tier: ExpenseTier; total: number; count: number }
  >();

  for (const row of transactions) {
    if (row.type !== "PENGELUARAN" || !row.expense_tier) continue;
    totalExpense += row.amount;
    tierTotals[row.expense_tier] += row.amount;

    const normalized = row.label.trim().toLowerCase();
    const key = `${row.expense_tier}::${normalized}`;
    const existing = itemMap.get(key);
    if (existing) {
      existing.total += row.amount;
      existing.count += 1;
    } else {
      itemMap.set(key, {
        label: row.label.trim(),
        tier: row.expense_tier,
        total: row.amount,
        count: 1,
      });
    }
  }

  if (totalExpense === 0) {
    return { totalExpense: 0, topTier: null, topItem: null, topItems: [] };
  }

  const tiers: ExpenseTier[] = ["PRIMER", "SEKUNDER", "TERSIER"];
  let bestTier: ExpenseTier = "PRIMER";
  for (const t of tiers) {
    if (tierTotals[t] > tierTotals[bestTier]) bestTier = t;
  }

  const topItems = [...itemMap.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, topN);

  return {
    totalExpense,
    topTier: {
      tier: bestTier,
      total: tierTotals[bestTier],
      ratio: tierTotals[bestTier] / totalExpense,
    },
    topItem: topItems[0] ?? null,
    topItems,
  };
}
