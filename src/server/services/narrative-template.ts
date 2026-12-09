// Pembentuk narasi JSON terstruktur deterministik (fallback template / stub AI).
// Format keluaran sesuai ai_feedbacks.narrative (Master Spec Bagian 3.4).

import type { BoncosReport } from "@/lib/engine/boncos";
import {
  roundBurnRate,
  roundNcfPercent,
  roundRunwayDays,
} from "@/lib/engine/rounding";
import type { EngineResult, SafeLimit } from "@/lib/engine/types";
import { formatLongDate } from "@/lib/format/date";
import {
  EXPENSE_TIER_LABELS,
  REGRESSION_STATUS_LABELS,
} from "@/lib/format/labels";
import { formatPercent } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";

export type StructuredNarrative = {
  dashboard_summary: string;
  boncos_highlight: string;
  analisis_insight: string;
  runway_insight: string;
};

export function buildTemplateNarrative(
  analytics: EngineResult,
  boncos: BoncosReport,
  safeLimit: SafeLimit,
): StructuredNarrative {
  const ncf = roundNcfPercent(analytics);
  const burn = roundBurnRate(analytics);
  const runway = roundRunwayDays(analytics);

  const statusText =
    analytics.healthStatus === "HEALTHY"
      ? "berada dalam kondisi sehat"
      : analytics.healthStatus === "CAUTION"
        ? "berada di zona waspada"
        : "berada di kondisi kritis";

  const dashboard_summary =
    ncf !== null
      ? `Arus kas Anda ${statusText} dengan rasio kas bersih ${formatPercent(ncf)} dan sisa saldo ${formatRupiah(analytics.currentBalance)}.`
      : `Arus kas Anda ${statusText} dengan sisa saldo ${formatRupiah(analytics.currentBalance)} tanpa pemasukan tercatat pada periode ini.`;

  const boncos_highlight =
    boncos.topTier && boncos.topItem
      ? `Periode ini pengeluaran terbesar berasal dari kategori ${EXPENSE_TIER_LABELS[boncos.topTier.tier]} (${formatPercent(Math.round(boncos.topTier.ratio * 1000) / 10)}), didominasi oleh pos "${boncos.topItem.label}" sebesar ${formatRupiah(boncos.topItem.total)}.`
      : "Belum ada pengeluaran tercatat pada periode data ini.";

  const limitNote =
    safeLimit.dailyLimit !== null
      ? `Batas aman harian hingga akhir bulan adalah ${formatRupiah(safeLimit.dailyLimit)} untuk ${safeLimit.remainingDays} hari tersisa.`
      : "Batas aman harian belum tersedia karena saldo sudah habis.";

  const analisis_insight = `${boncos_highlight} ${limitNote}`;

  let runway_insight: string;
  if (analytics.isSaldoSekarat && analytics.sekaratReason) {
    runway_insight = `Peringatan Saldo Sekarat: ${analytics.sekaratReason} Burn rate saat ini ${formatRupiah(burn)} per hari.`;
  } else if (
    analytics.regressionStatus === "DIPREDIKSI" &&
    analytics.depletionDate
  ) {
    runway_insight = `Dengan burn rate rata-rata ${formatRupiah(burn)} per hari (runway ${runway ?? 0} hari), tren regresi memprediksi saldo habis pada ${formatLongDate(analytics.depletionDate)}.`;
  } else if (analytics.runwayStatus === "TIDAK_TERHINGGA") {
    runway_insight =
      "Belum ada pengeluaran sehingga daya tahan kas tercatat tidak terhingga.";
  } else {
    runway_insight = `Burn rate rata-rata ${formatRupiah(burn)} per hari dengan status prediksi ${REGRESSION_STATUS_LABELS[analytics.regressionStatus].toLowerCase()}.`;
  }

  return {
    dashboard_summary,
    boncos_highlight,
    analisis_insight,
    runway_insight,
  };
}

export function parseStructuredNarrative(
  raw: string | null | undefined,
): StructuredNarrative | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StructuredNarrative>;
    if (
      typeof parsed.dashboard_summary === "string" &&
      typeof parsed.boncos_highlight === "string" &&
      typeof parsed.analisis_insight === "string" &&
      typeof parsed.runway_insight === "string"
    ) {
      return parsed as StructuredNarrative;
    }
    return null;
  } catch {
    return null;
  }
}
