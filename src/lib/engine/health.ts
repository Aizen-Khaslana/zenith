// Perhitungan status kesehatan 3-level, rasio NCF, rasio alokasi, dan
// Range Saldo Sekarat (PRD 7.2 & Master Spec 2.A). Fungsi murni.

import type { HealthStatus } from "@/lib/domain/enums";
import {
  HEALTHY_NCF_RATIO,
  RAWAN_BALANCE_RATIO,
  RAWAN_NCF_RATIO_MIN,
  SEKARAT_BALANCE_RATIO,
  SEKARAT_RUNWAY_DAYS,
} from "./constants";

import type { BatchAnalytics } from "./types";

export type HealthInput = {
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
  currentBalance: number;
  runwayDays: number | null;
};

export type HealthResult = Pick<
  BatchAnalytics,
  | "ncfRatio"
  | "healthStatus"
  | "ratioPrimer"
  | "ratioSekunder"
  | "ratioTersier"
  | "isSaldoSekarat"
  | "sekaratReason"
>;

export function computeHealth({
  openingBalance,
  totalIncome,
  totalExpense,
  expensePrimer,
  expenseSekunder,
  expenseTersier,
  currentBalance,
  runwayDays,
}: HealthInput): HealthResult {
  const ncfRatio =
    totalIncome > 0 ? (totalIncome - totalExpense) / totalIncome : null;

  const ratioPrimer = totalExpense > 0 ? expensePrimer / totalExpense : null;
  const ratioSekunder =
    totalExpense > 0 ? expenseSekunder / totalExpense : null;
  const ratioTersier = totalExpense > 0 ? expenseTersier / totalExpense : null;

  const totalPool = openingBalance + totalIncome;
  const batasSekarat = totalPool * SEKARAT_BALANCE_RATIO;
  const batasRawan = totalPool * RAWAN_BALANCE_RATIO;

  let sekaratReason: string | null = null;
  if (currentBalance <= 0) {
    sekaratReason = "Saldo kas sudah habis atau minus.";
  } else if (currentBalance <= batasSekarat) {
    sekaratReason = `Saldo berada di bawah atau sama dengan 10% total dana masuk.`;
  } else if (runwayDays !== null && runwayDays <= SEKARAT_RUNWAY_DAYS) {
    sekaratReason = `Daya tahan kas (runway) tersisa ${SEKARAT_RUNWAY_DAYS} hari atau kurang.`;
  }

  const isSaldoSekarat = sekaratReason !== null;

  let healthStatus: HealthStatus;
  if (
    isSaldoSekarat ||
    (ncfRatio !== null && ncfRatio < RAWAN_NCF_RATIO_MIN) ||
    (totalIncome === 0 && totalExpense > 0)
  ) {
    healthStatus = "CRITICAL";
  } else if (
    (ncfRatio !== null && ncfRatio < HEALTHY_NCF_RATIO) ||
    (totalPool > 0 && currentBalance <= batasRawan) ||
    ncfRatio === null
  ) {
    healthStatus = "CAUTION";
  } else {
    healthStatus = "HEALTHY";
  }

  return {
    ncfRatio,
    healthStatus,
    ratioPrimer,
    ratioSekunder,
    ratioTersier,
    isSaldoSekarat,
    sekaratReason,
  };
}
