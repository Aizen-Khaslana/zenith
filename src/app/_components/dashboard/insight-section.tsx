import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

import { RunwayCard } from "@/components/data-display/runway-card";
import { SafeLimitCard } from "@/components/data-display/safe-limit-card";
import { roundAllocationPercent, roundRunwayDays } from "@/lib/engine/rounding";
import type { EngineResult, SafeLimit } from "@/lib/engine/types";
import { formatLongDate } from "@/lib/format/date";

type InsightSectionProps = {
  directory: { id: string; name: string; updatedAt: string };
  analytics: EngineResult;
  safeLimit: SafeLimit;
};

const TIER_AMOUNT = {
  PRIMER: "expensePrimer",
  SEKUNDER: "expenseSekunder",
  TERSIER: "expenseTersier",
} as const;

/** Daya tahan, batas aman, dan direktori aktif (PRD 5.3). */
export function InsightSection({
  directory,
  analytics,
  safeLimit,
}: InsightSectionProps) {
  const base = `/directories/${encodeURIComponent(directory.id)}`;
  const burdenedPercent = safeLimit.burdenedTier
    ? roundAllocationPercent(
        analytics[TIER_AMOUNT[safeLimit.burdenedTier]],
        analytics.totalExpense,
      )
    : null;

  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <RunwayCard
        runwayStatus={analytics.runwayStatus}
        runwayDays={roundRunwayDays(analytics)}
        regressionStatus={analytics.regressionStatus}
        depletionDate={analytics.depletionDate}
        href={`${base}/runway`}
      />
      <SafeLimitCard
        safeLimit={safeLimit}
        burdenedPercent={burdenedPercent}
        href={`${base}/analysis`}
      />
      <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-6">
        <h2 className="text-lg font-semibold">Direktori aktif</h2>
        <p className="font-semibold break-words">{directory.name}</p>
        <p className="text-muted-foreground text-[13px]">
          Diperbarui {formatLongDate(directory.updatedAt)} ·{" "}
          {analytics.rowCount} transaksi
        </p>
        <Link
          href={base}
          className="text-brand-accent-strong mt-auto inline-flex w-fit items-center gap-1 rounded-sm pt-2 text-sm font-semibold hover:underline"
        >
          Buka direktori
          <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
        </Link>
      </section>
    </section>
  );
}
