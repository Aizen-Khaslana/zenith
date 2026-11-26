import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

import type { SafeLimit } from "@/lib/engine/types";
import { EXPENSE_TIER_LABELS } from "@/lib/format/labels";
import { formatPercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { Rupiah } from "./rupiah";

type SafeLimitCardProps = {
  safeLimit: SafeLimit;
  /** ρ kategori terbebani, sudah dibulatkan (roundAllocationPercent). */
  burdenedPercent: number | null;
  /** Tautan "Lihat analisis". */
  href?: string;
  className?: string;
};

/** Kartu batas aman harian dan kategori terbebani (PRD 7.6, AC-02.8, AC-02.9). */
export function SafeLimitCard({
  safeLimit,
  burdenedPercent,
  href,
  className,
}: SafeLimitCardProps) {
  const { dailyLimit, remainingDays, burdenedTier } = safeLimit;
  return (
    <section
      className={cn(
        "bg-card text-card-foreground border-border flex flex-col gap-3 rounded-xl border p-6",
        className,
      )}
    >
      <h2 className="text-lg font-semibold">Langkah kecil, dampak besar</h2>
      <p className="text-muted-foreground text-[13px]">Batas aman harian</p>
      {dailyLimit === null ? (
        <p className="text-sm font-semibold">
          Kas sudah habis. Tidak ada batas aman pengeluaran harian.
        </p>
      ) : (
        <p className="flex flex-wrap items-baseline gap-x-2">
          <Rupiah value={dailyLimit} className="text-[34px]/10 font-semibold" />
          <span className="text-muted-foreground text-sm">
            per hari selama {remainingDays} hari
          </span>
        </p>
      )}
      {burdenedTier ? (
        <p className="text-muted-foreground text-sm">
          Kategori terbebani: {EXPENSE_TIER_LABELS[burdenedTier]}
          {burdenedPercent !== null
            ? `, menyerap ${formatPercent(burdenedPercent)} pengeluaran.`
            : "."}
        </p>
      ) : null}
      {href ? (
        <Link
          href={href}
          className="text-brand-accent-strong mt-auto inline-flex w-fit items-center gap-1 rounded-sm pt-2 text-sm font-semibold hover:underline"
        >
          Lihat analisis
          <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
        </Link>
      ) : null}
    </section>
  );
}
