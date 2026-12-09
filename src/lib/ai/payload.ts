// Payload agregat untuk Gemini per scope (docs/KEPUTUSAN.md K14). Fungsi murni.
// Payload tidak pernah memuat nama atau email pengguna, nama direktori, daftar
// transaksi, atau label transaksi. Nama pos dikembalikan terpisah (posLabels)
// dan hanya dipakai server untuk mengisi placeholder {pos_n} saat ditampilkan.

import {
  AI_FREQUENT_MIN_COUNT,
  AI_MAX_LABELS,
  AI_SAVING_CUT_PERCENTS,
  AI_TREND_STABLE_PERCENT,
} from "@/lib/config/constants";
import type { ExpenseTier, RegressionStatus } from "@/lib/domain/enums";
import {
  computeMonthlyRecap,
  detectBoncos,
  type BoncosItemSummary,
  type BoncosReport,
  type MonthlyRecapItem,
  type TransactionWithLabel,
} from "@/lib/engine/boncos";
import { computeSaldoSekaratCode, type SekaratCode } from "@/lib/engine/health";
import {
  computeRiskLevel,
  computeRiskReason,
  type RiskLevel,
  type RiskReason,
} from "@/lib/engine/risk";
import {
  roundAllocationPercent,
  roundBurnRate,
  roundHalfUpRatio,
  roundNcfPercent,
  roundRunwayDays,
} from "@/lib/engine/rounding";
import { computeSafeLimit } from "@/lib/engine/safe-limit";
import type { EngineResult, SafeLimit } from "@/lib/engine/types";
import {
  HEALTH_STATUS_CODES,
  type HealthStatusCode,
  type TrendDirection,
} from "@/lib/format/labels";

export const AI_SCOPES = ["DASHBOARD", "ANALISIS", "RUNWAY"] as const;
export type AiScope = (typeof AI_SCOPES)[number];

const PERCENT = 100;

export type CommonPayload = {
  periode_hari: number;
  jumlah_transaksi: number;
  hari_aktif: number;
  status_kesehatan: HealthStatusCode;
  ncf_persen: number | null;
  saldo_menipis: boolean;
  alasan_saldo_menipis: SekaratCode | null;
};

export type DashboardPayload = CommonPayload & {
  total_pemasukan: number;
  total_pengeluaran: number;
  saldo_sekarang: number;
  runway_hari: number | null;
  status_runway: RegressionStatus;
  tanggal_habis: string | null;
  arah_tren: TrendDirection | null;
  tingkat_risiko: RiskLevel;
  tier_terbesar: ExpenseTier | null;
  persen_tier_terbesar: number | null;
  kelebihan_per_hari: number;
  pos_terbesar: {
    tier: ExpenseTier;
    nominal: number;
    persen_dari_total: number;
  } | null;
  batas_aman_harian: number | null;
  sisa_hari: number;
  /** Skenario pangkas Tersier untuk saran ke depan (K28). */
  skenario_hemat: SavingScenario[];
};

export type SavingScenario = { pangkas_persen: number; hemat_per_hari: number };

export type TierAmount = { nominal: number; persen: number | null };

export type AnalisisPayload = CommonPayload & {
  pengeluaran_per_tier: Record<ExpenseTier, TierAmount>;
  pos_teratas: {
    peringkat: number;
    tier: ExpenseTier;
    nominal: number;
    persen: number;
  }[];
  pemasukan_per_sumber: { INTERNAL: number; EKSTERNAL: number } | null;
  rekap_bulanan:
    | {
        bulan: string;
        pemasukan: number;
        pengeluaran: number;
        selisih: number;
      }[]
    | null;
  skenario_hemat: SavingScenario[];
  /** Pos dengan transaksi terbanyak dari semua pos, tanpa label (K27). */
  pos_tersering: { tier: ExpenseTier; jumlah_transaksi: number } | null;
};

export type WarningCode = "W-01" | "W-02" | "W-03" | "W-04";

export type RunwayPayload = CommonPayload & {
  saldo_sekarang: number;
  burn_rate: number;
  runway_hari: number | null;
  status_runway: RegressionStatus;
  tanggal_habis: string | null;
  arah_tren: TrendDirection | null;
  tingkat_risiko: RiskLevel;
  /** Kode alasan tingkat risiko; penjelasan risiko ditulis server (K28). */
  alasan_risiko: RiskReason | null;
  batas_aman_harian: number | null;
  sisa_hari: number;
  kelebihan_per_hari: number;
  kode_peringatan: WarningCode[];
};

export type PayloadByScope = {
  DASHBOARD: DashboardPayload;
  ANALISIS: AnalisisPayload;
  RUNWAY: RunwayPayload;
};

/** Semua hasil engine yang dibutuhkan payload, dihitung sekali. */
export type AiInputs = {
  analytics: EngineResult;
  openingBalance: number;
  boncos: BoncosReport;
  /** Pos dengan transaksi terbanyak; seri dimenangkan nominal terbesar. */
  frequentItem: BoncosItemSummary | null;
  monthlyRecap: readonly MonthlyRecapItem[];
  safeLimit: SafeLimit;
  risk: RiskLevel;
  riskReason: RiskReason | null;
  /** Kode banner tab Runway (dashboardWarnings), sudah memakai tanggal hari ini. */
  warningCodes: readonly WarningCode[];
};

export function buildAiInputs(args: {
  analytics: EngineResult;
  openingBalance: number;
  transactions: readonly TransactionWithLabel[];
  warningCodes: readonly WarningCode[];
}): AiInputs {
  const { analytics } = args;
  const safeLimit = computeSafeLimit({
    periodEnd: analytics.periodEnd,
    currentBalance: analytics.currentBalance,
    totalExpense: analytics.totalExpense,
    expensePrimer: analytics.expensePrimer,
    expenseSekunder: analytics.expenseSekunder,
    expenseTersier: analytics.expenseTersier,
  });
  const riskInput = {
    runwayStatus: analytics.runwayStatus,
    runwayDays: analytics.runwayDays,
    currentBalance: analytics.currentBalance,
    remainingDays: safeLimit.remainingDays,
  };
  return {
    analytics,
    openingBalance: args.openingBalance,
    boncos: detectBoncos(args.transactions, AI_MAX_LABELS),
    frequentItem: mostFrequentItem(args.transactions),
    monthlyRecap: computeMonthlyRecap(args.transactions),
    safeLimit,
    risk: computeRiskLevel(riskInput),
    riskReason: computeRiskReason(riskInput),
    warningCodes: args.warningCodes,
  };
}

/** Pos dengan transaksi terbanyak dari semua pos (bukan hanya lima teratas). */
function mostFrequentItem(
  transactions: readonly TransactionWithLabel[],
): BoncosItemSummary | null {
  // Urutan detectBoncos sudah dari nominal terbesar, jadi seri jatuh ke nominal.
  const all = detectBoncos(transactions, Number.POSITIVE_INFINITY).topItems;
  let best: BoncosItemSummary | null = null;
  for (const item of all) {
    if (!best || item.count > best.count) best = item;
  }
  return best && best.count >= AI_FREQUENT_MIN_COUNT ? best : null;
}

/** Nama pos untuk tampilan. Tidak pernah dikirim ke Gemini (K14). */
export type AiLabels = {
  /** Sesuai peringkat pos_teratas / pos_terbesar. */
  pos: readonly string[];
  posTersering: string | null;
};

export function posLabels(inputs: AiInputs): AiLabels {
  return {
    pos: inputs.boncos.topItems.map((item) => item.label),
    posTersering: inputs.frequentItem?.label ?? null,
  };
}

/** Rata-rata pengeluaran harian di atas batas aman, 0 bila tidak melebihi. */
function excessPerDay(analytics: EngineResult, safeLimit: SafeLimit): number {
  return Math.max(0, roundBurnRate(analytics) - (safeLimit.dailyLimit ?? 0));
}

/** Hemat per hari bila Tersier dipangkas sesuai AI_SAVING_CUT_PERCENTS. */
function savingScenarios(analytics: EngineResult): SavingScenario[] {
  return AI_SAVING_CUT_PERCENTS.map((p) => ({
    pangkas_persen: p,
    hemat_per_hari: roundHalfUpRatio(
      analytics.expenseTersier * p,
      PERCENT * analytics.dayCount,
      0,
    ),
  }));
}

function percentOf(part: number, total: number): number | null {
  return roundAllocationPercent(part, total);
}

function commonPayload({ analytics, openingBalance }: AiInputs): CommonPayload {
  return {
    periode_hari: analytics.dayCount,
    jumlah_transaksi: analytics.rowCount,
    hari_aktif: analytics.activeDayCount,
    status_kesehatan: HEALTH_STATUS_CODES[analytics.healthStatus],
    ncf_persen: roundNcfPercent(analytics),
    saldo_menipis: analytics.isSaldoSekarat,
    alasan_saldo_menipis: computeSaldoSekaratCode({
      openingBalance,
      totalIncome: analytics.totalIncome,
      totalExpense: analytics.totalExpense,
      currentBalance: analytics.currentBalance,
      dayCount: analytics.dayCount,
    }),
  };
}

function depletionDate(analytics: EngineResult): string | null {
  return analytics.regressionStatus === "DIPREDIKSI" ||
    analytics.regressionStatus === "ESTIMASI_RATA_RATA"
    ? analytics.depletionDate
    : null;
}

export function buildDashboardPayload(inputs: AiInputs): DashboardPayload {
  const { analytics, boncos, safeLimit } = inputs;
  const top = boncos.topItems[0] ?? null;
  return {
    ...commonPayload(inputs),
    total_pemasukan: analytics.totalIncome,
    total_pengeluaran: analytics.totalExpense,
    saldo_sekarang: analytics.currentBalance,
    runway_hari: roundRunwayDays(analytics),
    status_runway: analytics.regressionStatus,
    tanggal_habis: depletionDate(analytics),
    arah_tren: trendDirection(analytics),
    tingkat_risiko: inputs.risk,
    tier_terbesar: boncos.topTier?.tier ?? null,
    persen_tier_terbesar: boncos.topTier
      ? percentOf(boncos.topTier.total, boncos.totalExpense)
      : null,
    pos_terbesar: top
      ? {
          tier: top.tier,
          nominal: top.total,
          persen_dari_total: percentOf(top.total, boncos.totalExpense) ?? 0,
        }
      : null,
    batas_aman_harian: safeLimit.dailyLimit,
    sisa_hari: safeLimit.remainingDays,
    kelebihan_per_hari: excessPerDay(analytics, safeLimit),
    skenario_hemat: savingScenarios(analytics),
  };
}

export function buildAnalisisPayload(inputs: AiInputs): AnalisisPayload {
  const { analytics, boncos, monthlyRecap } = inputs;
  const tier = (nominal: number): TierAmount => ({
    nominal,
    persen: percentOf(nominal, analytics.totalExpense),
  });
  const internal = monthlyRecap.reduce((s, m) => s + m.internalIncome, 0);
  const external = monthlyRecap.reduce((s, m) => s + m.externalIncome, 0);
  return {
    ...commonPayload(inputs),
    pengeluaran_per_tier: {
      PRIMER: tier(analytics.expensePrimer),
      SEKUNDER: tier(analytics.expenseSekunder),
      TERSIER: tier(analytics.expenseTersier),
    },
    pos_teratas: boncos.topItems.slice(0, AI_MAX_LABELS).map((item, i) => ({
      peringkat: i + 1,
      tier: item.tier,
      nominal: item.total,
      persen: percentOf(item.total, boncos.totalExpense) ?? 0,
    })),
    pemasukan_per_sumber:
      analytics.totalIncome > 0
        ? { INTERNAL: internal, EKSTERNAL: external }
        : null,
    rekap_bulanan:
      monthlyRecap.length > 1
        ? monthlyRecap.map((m) => ({
            bulan: m.month,
            pemasukan: m.totalIncome,
            pengeluaran: m.totalExpense,
            selisih: m.netDiff,
          }))
        : null,
    skenario_hemat: savingScenarios(analytics),
    pos_tersering: inputs.frequentItem
      ? {
          tier: inputs.frequentItem.tier,
          jumlah_transaksi: inputs.frequentItem.count,
        }
      : null,
  };
}

/** Arah tren dari kemiringan regresi m terhadap rata-rata pengeluaran harian. */
export function trendDirection(
  analytics: Pick<EngineResult, "slopeM" | "dayCount" | "burnRate">,
): TrendDirection | null {
  const m = analytics.slopeM;
  if (m === null) return null;
  const change = Math.abs(m) * analytics.dayCount;
  if (change * PERCENT <= AI_TREND_STABLE_PERCENT * analytics.burnRate) {
    return "STABIL";
  }
  return m > 0 ? "NAIK" : "TURUN";
}

export function buildRunwayPayload(inputs: AiInputs): RunwayPayload {
  const { analytics, safeLimit } = inputs;
  const burn = roundBurnRate(analytics);
  return {
    ...commonPayload(inputs),
    saldo_sekarang: analytics.currentBalance,
    burn_rate: burn,
    runway_hari: roundRunwayDays(analytics),
    status_runway: analytics.regressionStatus,
    tanggal_habis: depletionDate(analytics),
    arah_tren: trendDirection(analytics),
    tingkat_risiko: inputs.risk,
    alasan_risiko: inputs.riskReason,
    batas_aman_harian: safeLimit.dailyLimit,
    sisa_hari: safeLimit.remainingDays,
    kelebihan_per_hari: excessPerDay(analytics, safeLimit),
    kode_peringatan: [...inputs.warningCodes],
  };
}

export function buildPayload<S extends AiScope>(
  scope: S,
  inputs: AiInputs,
): PayloadByScope[S] {
  const builders: { [K in AiScope]: (i: AiInputs) => PayloadByScope[K] } = {
    DASHBOARD: buildDashboardPayload,
    ANALISIS: buildAnalisisPayload,
    RUNWAY: buildRunwayPayload,
  };
  return builders[scope](inputs);
}
