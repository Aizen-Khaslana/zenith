import { HealthStatusCard } from "@/components/data-display/health-status-card";
import { Rupiah } from "@/components/data-display/rupiah";
import { StatCard } from "@/components/data-display/stat-card";
import { roundNcfPercent } from "@/lib/engine/rounding";
import type { EngineResult } from "@/lib/engine/types";
import { formatDateRange } from "@/lib/format/date";
import { formatRupiah } from "@/lib/format/rupiah";

type SummarySectionProps = {
  analytics: EngineResult;
  openingBalance: number;
};

/** Ringkasan angka dan status kesehatan (PRD 5.3, AC-02.1). */
export function SummarySection({
  analytics,
  openingBalance,
}: SummarySectionProps) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Total pemasukan"
        value={<Rupiah value={analytics.totalIncome} />}
        hint={formatDateRange(analytics.periodStart, analytics.periodEnd)}
      />
      <StatCard
        label="Total pengeluaran"
        value={<Rupiah value={analytics.totalExpense} />}
        hint="Primer, sekunder, dan tersier"
      />
      <StatCard
        variant="inverse"
        label="Saldo saat ini"
        value={<Rupiah value={analytics.currentBalance} />}
        hint={`Termasuk saldo awal ${formatRupiah(openingBalance)}`}
      />
      <HealthStatusCard
        status={analytics.healthStatus}
        ncfPercent={roundNcfPercent(analytics)}
      />
    </section>
  );
}
