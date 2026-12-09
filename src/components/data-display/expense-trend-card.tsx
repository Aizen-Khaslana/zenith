import { EmptyState } from "@/components/feedback/empty-state";
import type { EngineResult } from "@/lib/engine/types";
import { cn } from "@/lib/utils";

import { ExpenseTrendChart } from "./expense-trend-chart";
import { buildTrendSeries, type TrendSeriesInput } from "./trend-series";

type ExpenseTrendCardProps = {
  analytics: Pick<
    EngineResult,
    | "totalExpense"
    | "regressionStatus"
    | "slopeM"
    | "interceptC"
    | "depletionDate"
  >;
  dailyExpenses: TrendSeriesInput["dailyExpenses"];
  title?: string;
  /** Batas aman harian untuk garis acuan (Rancangan 11). */
  safeDailyLimit?: number | null;
  /** Isi tambahan di bawah grafik, misalnya catatan W-04. */
  children?: React.ReactNode;
  className?: string;
};

/**
 * Card grafik tren pengeluaran harian (PRD 5.4, K-90), dipakai Dashboard,
 * Analisis, dan Runway. SUDAH_HABIS tanpa penanda tanggal (AC-03.2).
 */
export function ExpenseTrendCard({
  analytics,
  dailyExpenses,
  title = "Tren pengeluaran harian",
  safeDailyLimit = null,
  children,
  className,
}: ExpenseTrendCardProps) {
  return (
    <section
      className={cn(
        "bg-card text-card-foreground border-border flex min-w-0 flex-col gap-5 rounded-xl border p-6",
        className,
      )}
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      {analytics.totalExpense === 0 ? (
        <EmptyState
          title="Belum ada pengeluaran"
          description="Belum ada pengeluaran sehingga burn rate dan tren tidak dapat dihitung"
          className="border-0 py-8"
        />
      ) : (
        <ExpenseTrendChart
          points={buildTrendSeries({
            dailyExpenses,
            regressionStatus: analytics.regressionStatus,
            slopeM: analytics.slopeM,
            interceptC: analytics.interceptC,
            depletionDate: analytics.depletionDate,
          })}
          depletionDate={
            analytics.regressionStatus === "SUDAH_HABIS"
              ? null
              : analytics.depletionDate
          }
          safeDailyLimit={safeDailyLimit}
        />
      )}
      {children}
    </section>
  );
}
