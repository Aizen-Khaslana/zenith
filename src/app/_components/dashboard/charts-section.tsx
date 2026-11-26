import { AllocationChart } from "@/components/data-display/allocation-chart";
import { ExpenseTrendChart } from "@/components/data-display/expense-trend-chart";
import {
  buildTrendSeries,
  type TrendSeriesInput,
} from "@/components/data-display/trend-series";
import type { EngineResult } from "@/lib/engine/types";

type ChartsSectionProps = {
  analytics: EngineResult;
  dailyExpenses: TrendSeriesInput["dailyExpenses"];
};

const CARD =
  "bg-card border-border flex min-w-0 flex-col gap-5 rounded-xl border p-6";

/** Grafik tren dan alokasi pengeluaran (PRD 5.3). */
export function ChartsSection({
  analytics,
  dailyExpenses,
}: ChartsSectionProps) {
  const points = buildTrendSeries({
    dailyExpenses,
    regressionStatus: analytics.regressionStatus,
    slopeM: analytics.slopeM,
    interceptC: analytics.interceptC,
    depletionDate: analytics.depletionDate,
  });
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className={CARD}>
        <h2 className="text-lg font-semibold">Tren pengeluaran harian</h2>
        <ExpenseTrendChart
          points={points}
          depletionDate={analytics.depletionDate}
        />
      </div>
      <div className={CARD}>
        <h2 className="text-lg font-semibold">Alokasi pengeluaran</h2>
        <AllocationChart
          expensePrimer={analytics.expensePrimer}
          expenseSekunder={analytics.expenseSekunder}
          expenseTersier={analytics.expenseTersier}
        />
      </div>
    </section>
  );
}
