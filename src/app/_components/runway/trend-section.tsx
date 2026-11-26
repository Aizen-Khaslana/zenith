import { ExpenseTrendChart } from "@/components/data-display/expense-trend-chart";
import {
  buildTrendSeries,
  type TrendSeriesInput,
} from "@/components/data-display/trend-series";
import { Banner } from "@/components/feedback/banner";
import { EmptyState } from "@/components/feedback/empty-state";
import type { EngineResult } from "@/lib/engine/types";
import { WARNING_MESSAGES } from "@/lib/messages";

type TrendSectionProps = {
  analytics: EngineResult;
  dailyExpenses: TrendSeriesInput["dailyExpenses"];
};

/** Line Chart dengan catatan asumsi W-04 di dekatnya (PRD 5.4, K-90). */
export function TrendSection({ analytics, dailyExpenses }: TrendSectionProps) {
  return (
    <section className="bg-card text-card-foreground border-border flex min-w-0 flex-col gap-5 rounded-xl border p-6">
      <h2 className="text-lg font-semibold">Tren pengeluaran harian</h2>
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
        />
      )}
      <Banner code="W-04" message={WARNING_MESSAGES["W-04"]()} />
    </section>
  );
}
