import { AllocationChart } from "@/components/data-display/allocation-chart";
import { ExpenseTrendCard } from "@/components/data-display/expense-trend-card";
import { type TrendSeriesInput } from "@/components/data-display/trend-series";
import type { EngineResult } from "@/lib/engine/types";

type ChartsSectionProps = {
  analytics: EngineResult;
  dailyExpenses: TrendSeriesInput["dailyExpenses"];
};

/** Grafik tren dan alokasi pengeluaran pada Dashboard (PRD 5.3). */
export function ChartsSection({
  analytics,
  dailyExpenses,
}: ChartsSectionProps) {
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <ExpenseTrendCard analytics={analytics} dailyExpenses={dailyExpenses} />
      <section className="bg-card border-border flex min-w-0 flex-col gap-5 rounded-xl border p-6">
        <h2 className="text-lg font-semibold">Alokasi pengeluaran</h2>
        <AllocationChart
          expensePrimer={analytics.expensePrimer}
          expenseSekunder={analytics.expenseSekunder}
          expenseTersier={analytics.expenseTersier}
        />
      </section>
    </section>
  );
}
