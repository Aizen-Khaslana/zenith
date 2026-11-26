import { Rupiah } from "@/components/data-display/rupiah";
import { StatCard } from "@/components/data-display/stat-card";
import { roundNcfPercent } from "@/lib/engine/rounding";
import type { EngineResult } from "@/lib/engine/types";
import { formatPercent } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";

type SummarySectionProps = {
  analytics: EngineResult;
  openingBalance: number;
};

/** Empat angka ringkasan Analisis (PRD 5.3, AC-02.1, AC-02.3, AC-02.4). */
export function SummarySection({
  analytics,
  openingBalance,
}: SummarySectionProps) {
  const ncf = roundNcfPercent(analytics);
  return (
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        label="Pemasukan"
        value={<Rupiah value={analytics.totalIncome} />}
        hint={`Saldo awal ${formatRupiah(openingBalance)}`}
      />
      <StatCard
        label="Pengeluaran"
        value={<Rupiah value={analytics.totalExpense} />}
        hint="Total seluruh jenis pengeluaran"
      />
      <StatCard
        label="Saldo saat ini"
        value={<Rupiah value={analytics.currentBalance} />}
        hint="Saldo awal ditambah pemasukan, dikurangi pengeluaran"
      />
      <StatCard
        label="Rasio arus kas bersih"
        value={ncf === null ? "Tidak tersedia" : formatPercent(ncf)}
        hint={
          ncf === null
            ? "Tidak ada pemasukan pada periode data"
            : `Status ${analytics.healthStatus}`
        }
      />
    </section>
  );
}
