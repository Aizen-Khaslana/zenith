"use client";

import { PieChartIcon } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

import { EmptyState } from "@/components/feedback/empty-state";
import type { ExpenseTier } from "@/lib/domain/enums";
import { roundAllocationPercent } from "@/lib/engine/rounding";
import { EXPENSE_TIER_LABELS } from "@/lib/format/labels";
import { formatPercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { Rupiah } from "./rupiah";
import { TIER_BG, TIER_COLOR, TIERS } from "./tier-style";

type AllocationChartProps = {
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
  /**
   * Legenda per kategori di bawah donut. Dimatikan bila kartu sudah memuat
   * AllocationBars dengan penanda warna yang sama (KD-2).
   */
  showLegend?: boolean;
  className?: string;
};

/** Grafik donut alokasi pengeluaran dengan legenda (PRD 5.3, AC-02.2). */
export function AllocationChart({
  expensePrimer,
  expenseSekunder,
  expenseTersier,
  showLegend = true,
  className,
}: AllocationChartProps) {
  const amounts: Record<ExpenseTier, number> = {
    PRIMER: expensePrimer,
    SEKUNDER: expenseSekunder,
    TERSIER: expenseTersier,
  };
  const total = expensePrimer + expenseSekunder + expenseTersier;

  if (total === 0) {
    return (
      <EmptyState
        icon={PieChartIcon}
        title="Belum ada pengeluaran pada direktori ini"
        description="Alokasi pengeluaran tampil setelah ada transaksi Pengeluaran."
        className={cn("border-0 py-8", className)}
      />
    );
  }

  const slices = TIERS.map((tier) => ({
    tier,
    label: EXPENSE_TIER_LABELS[tier],
    amount: amounts[tier],
    percent: roundAllocationPercent(amounts[tier], total) ?? 0,
  }));

  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <div className="flex flex-wrap items-center gap-6">
        <div
          className="relative size-40 shrink-0"
          role="img"
          aria-label={`Alokasi pengeluaran: ${slices
            .map((s) => `${s.label} ${formatPercent(s.percent)}`)
            .join(", ")}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices.filter((s) => s.amount > 0)}
                dataKey="amount"
                nameKey="label"
                innerRadius="72%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                stroke="var(--color-card)"
                strokeWidth={3}
                isAnimationActive={false}
              >
                {slices
                  .filter((s) => s.amount > 0)
                  .map((s) => (
                    <Cell key={s.tier} fill={TIER_COLOR[s.tier]} />
                  ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-muted-foreground text-sm">Total</p>
          <Rupiah
            value={total}
            className="text-2xl font-semibold tabular-nums"
          />
          <p className="text-muted-foreground text-sm">3 kategori</p>
        </div>
      </div>
      {showLegend ? (
        <ul className="flex flex-col gap-3">
          {slices.map((s) => (
            <li
              key={s.tier}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm"
            >
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn("size-2.5 rounded-full", TIER_BG[s.tier])}
                />
                {s.label}
              </span>
              <span className="tabular-nums">
                <Rupiah value={s.amount} /> · {formatPercent(s.percent)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
