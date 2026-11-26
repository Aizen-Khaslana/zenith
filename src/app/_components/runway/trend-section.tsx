import { ExpenseTrendCard } from "@/components/data-display/expense-trend-card";
import { type TrendSeriesInput } from "@/components/data-display/trend-series";
import { Banner } from "@/components/feedback/banner";
import type { EngineResult } from "@/lib/engine/types";
import { WARNING_MESSAGES } from "@/lib/messages";

type TrendSectionProps = {
  analytics: EngineResult;
  dailyExpenses: TrendSeriesInput["dailyExpenses"];
};

/** Line Chart dengan catatan asumsi W-04 di dekatnya (PRD 5.4, K-90). */
export function TrendSection({ analytics, dailyExpenses }: TrendSectionProps) {
  return (
    <ExpenseTrendCard analytics={analytics} dailyExpenses={dailyExpenses}>
      <Banner code="W-04" message={WARNING_MESSAGES["W-04"]()} />
    </ExpenseTrendCard>
  );
}
