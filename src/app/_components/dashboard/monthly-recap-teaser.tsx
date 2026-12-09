"use client";

import { ArrowUpRightIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BoncosReport, MonthlyRecapItem } from "@/lib/engine/boncos";
import type { SafeLimit } from "@/lib/engine/types";
import { formatLongDate } from "@/lib/format/date";
import { EXPENSE_TIER_LABELS } from "@/lib/format/labels";
import { formatRupiah, formatRupiahCompact } from "@/lib/format/rupiah";

type MonthlyRecapTeaserProps = {
  latestMonth: MonthlyRecapItem | null;
  boncos: BoncosReport;
  safeLimit: SafeLimit;
  burnRate: number;
};

/**
 * Teaser Strip Rekapitulasi Bulan Ini dengan 3 pill chip + Modal Bedah Detail.
 */
export function MonthlyRecapTeaser({
  latestMonth,
  boncos,
  safeLimit,
  burnRate,
}: MonthlyRecapTeaserProps) {
  const [open, setOpen] = useState(false);

  const reduciblePool =
    (latestMonth?.expenseTersier ?? 0) +
    Math.floor((latestMonth?.expenseSekunder ?? 0) * 0.5);
  const extraRunwayDays =
    burnRate > 0 ? Math.round((reduciblePool / burnRate) * 10) / 10 : 0;

  return (
    <>
      <section className="bg-card border-border flex flex-wrap items-center justify-between gap-4 rounded-xl border px-6 py-5">
        <div className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold">
            Rekapitulasi Bulan Ini
            {latestMonth ? ` (${latestMonth.month})` : ""}
          </h2>
          <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
            <span className="rounded-md bg-amber-50 px-3 py-1.5 text-amber-800">
              Paling Boncos:{" "}
              {boncos.topTier
                ? `${EXPENSE_TIER_LABELS[boncos.topTier.tier]} ${formatRupiahCompact(boncos.topTier.total)}`
                : "Belum ada"}
            </span>
            <span className="rounded-md bg-emerald-50 px-3 py-1.5 text-emerald-800">
              Paling Hemat:{" "}
              {latestMonth?.smallestExpense
                ? `${EXPENSE_TIER_LABELS[latestMonth.smallestExpense.expenseTier]} ${formatRupiahCompact(latestMonth.smallestExpense.amount)}`
                : "Belum ada"}
            </span>
            <span className="bg-muted text-foreground rounded-md px-3 py-1.5">
              Batas Aman:{" "}
              {safeLimit.dailyLimit !== null
                ? `${formatRupiahCompact(safeLimit.dailyLimit)}/hari`
                : "Tidak tersedia"}
            </span>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          className="gap-1.5 rounded-sm text-xs font-semibold"
        >
          Bedah Detail
          <ArrowUpRightIcon className="size-3.5" />
        </Button>
      </section>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              Bedah Keuangan Bulan Ini
              {latestMonth ? ` · ${latestMonth.month}` : ""}
            </DialogTitle>
            <DialogDescription>
              Ringkasan 4 poin utama untuk mengendalikan arus kas bulan
              berjalan.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs font-semibold uppercase">
                1. Pengeluaran Terbesar
              </p>
              {latestMonth?.largestExpense ? (
                <div className="mt-2 flex flex-col gap-1">
                  <p className="text-sm font-semibold">
                    {latestMonth.largestExpense.label}
                  </p>
                  <p className="text-lg font-bold text-red-600">
                    {formatRupiah(latestMonth.largestExpense.amount)}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {formatLongDate(latestMonth.largestExpense.date)} ·{" "}
                    {
                      EXPENSE_TIER_LABELS[
                        latestMonth.largestExpense.expenseTier
                      ]
                    }
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground mt-2 text-sm">
                  Tidak ada pengeluaran.
                </p>
              )}
            </div>

            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs font-semibold uppercase">
                2. Pengeluaran Terkecil
              </p>
              {latestMonth?.smallestExpense ? (
                <div className="mt-2 flex flex-col gap-1">
                  <p className="text-sm font-semibold">
                    {latestMonth.smallestExpense.label}
                  </p>
                  <p className="text-lg font-bold">
                    {formatRupiah(latestMonth.smallestExpense.amount)}
                  </p>
                  <p className="text-muted-foreground text-xs">
                    {formatLongDate(latestMonth.smallestExpense.date)} ·{" "}
                    {
                      EXPENSE_TIER_LABELS[
                        latestMonth.smallestExpense.expenseTier
                      ]
                    }
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground mt-2 text-sm">
                  Tidak ada pengeluaran.
                </p>
              )}
            </div>

            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs font-semibold uppercase">
                3. Yang Bisa Dikurangi
              </p>
              <p className="mt-2 text-lg font-bold text-emerald-700">
                {formatRupiah(reduciblePool)}
              </p>
              <p className="text-muted-foreground mt-1 text-xs">
                Potensi penghematan dari pos Tersier (100%) &amp; Sekunder
                (50%). Berpotensi menambah runway sekitar{" "}
                <strong>{extraRunwayDays} hari</strong>.
              </p>
            </div>

            <div className="border-border rounded-lg border p-4">
              <p className="text-muted-foreground text-xs font-semibold uppercase">
                4. Ringkasan Arus Kas
              </p>
              {latestMonth ? (
                <div className="mt-2 flex flex-col gap-1 text-xs">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Pemasukan Internal
                    </span>
                    <span className="font-medium">
                      {formatRupiah(latestMonth.internalIncome)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Pemasukan Eksternal
                    </span>
                    <span className="font-medium">
                      {formatRupiah(latestMonth.externalIncome)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Total Pengeluaran
                    </span>
                    <span className="font-medium">
                      {formatRupiah(latestMonth.totalExpense)}
                    </span>
                  </div>
                  <div className="border-border mt-1 flex justify-between border-t pt-1 font-semibold">
                    <span>Selisih Bersih</span>
                    <span>{formatRupiah(latestMonth.netDiff)}</span>
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground mt-2 text-sm">-</p>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
