import { StatCard } from "@/components/data-display/stat-card";
import {
  burnRateText,
  predictionHeadline,
  predictionLabel,
  runwayHeadline,
} from "@/components/data-display/runway-text";
import { diffDays } from "@/lib/date/calendar";
import {
  roundBurnRate,
  roundRunwayDays,
  roundRunwayGap,
} from "@/lib/engine/rounding";
import type { EngineResult } from "@/lib/engine/types";
import { formatDecimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";

// Runway dan selisih ditampilkan satu desimal (PRD 7.8).
const DAYS_DECIMALS = 1;

const GAP_DIRECTION = {
  REGRESSION_EARLIER: "Prediksi regresi lebih cepat.",
  REGRESSION_LATER: "Prediksi regresi lebih lambat.",
  SAME: "",
} as const;

/** Pembanding dua metode untuk DIPREDIKSI (PRD 7.4, AC-03.1, K-85). */
function comparisonText(analytics: EngineResult): string | null {
  const runway = roundRunwayDays(analytics);
  if (
    analytics.regressionStatus !== "DIPREDIKSI" ||
    analytics.runwayStatus !== "NORMAL" ||
    !analytics.depletionDate ||
    runway === null
  ) {
    return null;
  }
  const n = diffDays(analytics.depletionDate, analytics.periodEnd);
  const gap = roundRunwayGap(analytics, n);
  const base = `Estimasi rata-rata ${formatDecimal(runway, DAYS_DECIMALS)} hari, selisih sekitar ${formatDecimal(gap.days, DAYS_DECIMALS)} hari`;
  const direction = GAP_DIRECTION[gap.direction];
  return direction ? `${base}. ${direction}` : `${base}.`;
}

/** Burn rate, runway, dan tanggal habis (PRD 5.4). */
export function MetricsSection({ analytics }: { analytics: EngineResult }) {
  const burnRate = roundBurnRate(analytics);
  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <StatCard
        label="Burn rate"
        value={burnRateText(burnRate)}
        hint={`Rata-rata pengeluaran harian: ${formatRupiah(analytics.totalExpense)} dibagi ${analytics.dayCount} hari`}
      />
      <StatCard
        variant="inverse"
        label="Runway"
        value={runwayHeadline(
          analytics.runwayStatus,
          roundRunwayDays(analytics),
        )}
        hint={
          analytics.runwayStatus === "NORMAL"
            ? "Estimasi berbasis burn rate"
            : undefined
        }
      />
      <StatCard
        label={`Tanggal habis · ${predictionLabel(analytics.regressionStatus).toLowerCase()}`}
        value={predictionHeadline(
          analytics.regressionStatus,
          analytics.depletionDate,
        )}
        hint={comparisonText(analytics) ?? undefined}
      />
    </section>
  );
}
