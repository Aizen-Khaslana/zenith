// Status kesehatan, rasio NCF, rasio alokasi, dan indikator Saldo Sekarat.
// Status utama mengikuti PRD 7.2 dengan aritmetika bilangan bulat
// (docs/KEPUTUSAN.md K1). Saldo Sekarat adalah indikator terpisah dan tidak
// memengaruhi status utama. Fungsi murni.

import { HEALTHY_RATIO_PERCENT } from "@/lib/config/constants";
import type { HealthStatus } from "@/lib/domain/enums";

import { SEKARAT_BALANCE_PERCENT, SEKARAT_RUNWAY_DAYS } from "./constants";
import type { BatchAnalytics } from "./types";

export type HealthInput = {
  openingBalance: number;
  totalIncome: number;
  totalExpense: number;
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
  currentBalance: number;
  /** N_hari, untuk membandingkan runway tanpa pecahan. */
  dayCount: number;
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

/**
 * Status utama PRD 7.2: SEHAT bila 100 × (I - E) ≥ 20 × I, RAWAN bila
 * I - E ≥ 0 dan bukan SEHAT, selain itu KRITIS (termasuk I = 0 dengan E > 0).
 * Seluruh perbandingan memakai bilangan bulat.
 */
export function computeHealthStatus(
  totalIncome: number,
  totalExpense: number,
): HealthStatus {
  const net = totalIncome - totalExpense;
  if (net * 100 >= HEALTHY_RATIO_PERCENT * totalIncome) return "HEALTHY";
  if (net >= 0) return "CAUTION";
  return "CRITICAL";
}

/** Kode pemicu Saldo Sekarat, urutan sama dengan pemeriksaan di bawah. */
export type SekaratCode = "SALDO_HABIS" | "SALDO_RENDAH" | "RUNWAY_PENDEK";

type SekaratInput = Pick<
  HealthInput,
  | "openingBalance"
  | "totalIncome"
  | "totalExpense"
  | "currentBalance"
  | "dayCount"
>;

/**
 * Indikator Saldo Sekarat (K1), dievaluasi berurutan dengan bilangan bulat:
 * saldo habis, saldo paling banyak SEKARAT_BALANCE_PERCENT dari (S_0 + I),
 * atau runway paling lama SEKARAT_RUNWAY_DAYS hari (S_now × N ≤ 3 × E).
 */
export function computeSaldoSekaratCode({
  openingBalance,
  totalIncome,
  totalExpense,
  currentBalance,
  dayCount,
}: SekaratInput): SekaratCode | null {
  const totalPool = openingBalance + totalIncome;
  if (currentBalance <= 0) return "SALDO_HABIS";
  if (currentBalance * 100 <= SEKARAT_BALANCE_PERCENT * totalPool) {
    return "SALDO_RENDAH";
  }
  if (
    totalExpense > 0 &&
    currentBalance * dayCount <= SEKARAT_RUNWAY_DAYS * totalExpense
  ) {
    return "RUNWAY_PENDEK";
  }
  return null;
}

const SEKARAT_MESSAGES: Record<SekaratCode, string> = {
  SALDO_HABIS: "Saldo kas sudah habis atau minus.",
  SALDO_RENDAH: `Saldo tersisa paling banyak ${SEKARAT_BALANCE_PERCENT}% dari total dana masuk.`,
  RUNWAY_PENDEK: `Daya tahan kas (runway) tersisa ${SEKARAT_RUNWAY_DAYS} hari atau kurang.`,
};

/** Kalimat alasan Saldo Sekarat (kolom sekarat_reason), null bila aman. */
export function computeSaldoSekarat(input: SekaratInput): string | null {
  const code = computeSaldoSekaratCode(input);
  return code ? SEKARAT_MESSAGES[code] : null;
}

export function computeHealth(input: HealthInput): HealthResult {
  const {
    totalIncome,
    totalExpense,
    expensePrimer,
    expenseSekunder,
    expenseTersier,
  } = input;
  const ncfRatio =
    totalIncome > 0 ? (totalIncome - totalExpense) / totalIncome : null;

  const ratioPrimer = totalExpense > 0 ? expensePrimer / totalExpense : null;
  const ratioSekunder =
    totalExpense > 0 ? expenseSekunder / totalExpense : null;
  const ratioTersier = totalExpense > 0 ? expenseTersier / totalExpense : null;

  const sekaratReason = computeSaldoSekarat(input);

  return {
    ncfRatio,
    healthStatus: computeHealthStatus(totalIncome, totalExpense),
    ratioPrimer,
    ratioSekunder,
    ratioTersier,
    isSaldoSekarat: sekaratReason !== null,
    sekaratReason,
  };
}
