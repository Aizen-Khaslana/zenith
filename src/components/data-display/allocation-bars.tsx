import type { ExpenseTier } from "@/lib/domain/enums";
import { roundAllocationPercent } from "@/lib/engine/rounding";
import { EXPENSE_TIER_LABELS } from "@/lib/format/labels";
import { formatPercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { Rupiah } from "./rupiah";
import { TIER_BG, TIERS } from "./tier-style";

type AllocationBarsProps = {
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
  className?: string;
};

/** Batang per jenis dengan nominal dan persentase (desain 04, K-99). */
export function AllocationBars({
  expensePrimer,
  expenseSekunder,
  expenseTersier,
  className,
}: AllocationBarsProps) {
  const amounts: Record<ExpenseTier, number> = {
    PRIMER: expensePrimer,
    SEKUNDER: expenseSekunder,
    TERSIER: expenseTersier,
  };
  const total = expensePrimer + expenseSekunder + expenseTersier;
  if (total === 0) {
    return (
      <p className={cn("text-muted-foreground text-sm", className)}>
        Belum ada pengeluaran pada direktori ini
      </p>
    );
  }
  return (
    <ul className={cn("flex flex-col gap-5", className)}>
      {TIERS.map((tier) => {
        const percent = roundAllocationPercent(amounts[tier], total) ?? 0;
        return (
          <li
            key={tier}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 text-sm sm:grid-cols-[minmax(4.5rem,6rem)_minmax(0,1fr)_auto_auto]"
          >
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={cn("size-2.5 rounded-full", TIER_BG[tier])}
              />
              {EXPENSE_TIER_LABELS[tier]}
            </span>
            <span
              aria-hidden="true"
              className="bg-accent col-span-2 row-start-2 h-2 overflow-hidden rounded-full sm:col-span-1 sm:row-start-auto"
            >
              <span
                className={cn("block h-full rounded-full", TIER_BG[tier])}
                style={{ width: `${percent}%` }}
              />
            </span>
            <span className="flex justify-end gap-3 tabular-nums sm:contents">
              <Rupiah
                value={amounts[tier]}
                className="font-semibold sm:text-right"
              />
              <span className="text-muted-foreground sm:text-right">
                {formatPercent(percent)}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
