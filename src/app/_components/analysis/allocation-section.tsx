import { AllocationBars } from "@/components/data-display/allocation-bars";
import { AllocationChart } from "@/components/data-display/allocation-chart";
import type { EngineResult } from "@/lib/engine/types";

const CARD =
  "bg-card text-card-foreground border-border flex min-w-0 flex-col gap-5 rounded-xl border p-6";

/** Alokasi pengeluaran dan "Ke mana uang Anda mengalir?" (PRD 5.3, K-99). */
export function AllocationSection({ analytics }: { analytics: EngineResult }) {
  const tiers = {
    expensePrimer: analytics.expensePrimer,
    expenseSekunder: analytics.expenseSekunder,
    expenseTersier: analytics.expenseTersier,
  };
  return (
    <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
      <div className={CARD}>
        <h2 className="text-lg font-semibold">Alokasi pengeluaran</h2>
        <AllocationChart {...tiers} />
      </div>
      <div className={CARD}>
        <h2 className="text-lg font-semibold">Ke mana uang Anda mengalir?</h2>
        <AllocationBars {...tiers} />
      </div>
    </section>
  );
}
