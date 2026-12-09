"use client";

import { ActivityIcon, LayoutDashboardIcon, PieChartIcon } from "lucide-react";

import { AllocationBars } from "@/components/data-display/allocation-bars";
import { AllocationChart } from "@/components/data-display/allocation-chart";
import { AnimatedRupiah } from "@/components/data-display/animated-number";
import { ExpenseTrendCard } from "@/components/data-display/expense-trend-card";
import { Rupiah } from "@/components/data-display/rupiah";
import { RunwayCard } from "@/components/data-display/runway-card";
import { runwayHeadline } from "@/components/data-display/runway-text";
import { RunwayTimelineBar } from "@/components/data-display/runway-timeline-bar";
import { buildRunwayTimeline } from "@/components/data-display/runway-timeline";
import { StatCard } from "@/components/data-display/stat-card";
import type { TrendSeriesInput } from "@/components/data-display/trend-series";
import { WarningList } from "@/components/feedback/warning-list";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { BoncosReport, MonthlyRecapItem } from "@/lib/engine/boncos";
import {
  roundBurnRate,
  roundNcfPercent,
  roundRunwayDays,
} from "@/lib/engine/rounding";
import type { EngineResult, SafeLimit } from "@/lib/engine/types";
import { formatDateRange, formatLongDate } from "@/lib/format/date";
import {
  EXPENSE_TIER_LABELS,
  REGRESSION_STATUS_LABELS,
} from "@/lib/format/labels";
import { formatDecimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";
import { DashboardSummarySection } from "@/app/_components/narasi/dashboard-summary-section";
import { ScopeNarrativeSection } from "@/app/_components/narasi/scope-narrative-section";
import { RiskChip } from "@/components/data-display/risk-chip";
import type { RiskLevel } from "@/lib/engine/risk";
import type { NarrativeView } from "@/server/services/narrative-service";

import type { DashboardWarnings } from "./dashboard-warnings";
import { EkgHealthCard } from "./ekg-health-card";
import { MonthlyRecapTeaser } from "./monthly-recap-teaser";

type DashboardTabsProps = {
  analytics: EngineResult;
  openingBalance: number;
  dailyExpenses: TrendSeriesInput["dailyExpenses"];
  boncos: BoncosReport;
  monthlyRecap: readonly MonthlyRecapItem[];
  safeLimit: SafeLimit;
  warnings: DashboardWarnings;
  directoryId: string;
  risk: RiskLevel;
  narratives: {
    dashboard: NarrativeView<"DASHBOARD">;
    analisis: NarrativeView<"ANALISIS">;
    runway: NarrativeView<"RUNWAY">;
  };
};

export function DashboardTabs({
  analytics,
  openingBalance,
  dailyExpenses,
  boncos,
  monthlyRecap,
  safeLimit,
  warnings,
  directoryId,
  risk,
  narratives,
}: DashboardTabsProps) {
  const ncfPercent = roundNcfPercent(analytics);
  const burnRate = roundBurnRate(analytics);
  const runwayDays = roundRunwayDays(analytics);
  const latestMonth = monthlyRecap[monthlyRecap.length - 1] ?? null;

  const totalInternal = monthlyRecap.reduce((s, m) => s + m.internalIncome, 0);
  const totalExternal = monthlyRecap.reduce((s, m) => s + m.externalIncome, 0);

  const timelineMarkers = buildRunwayTimeline({
    periodEnd: analytics.periodEnd,
    runwayStatus: analytics.runwayStatus,
    runwayDays: analytics.runwayDays,
    regressionStatus: analytics.regressionStatus,
    depletionDate: analytics.depletionDate,
  });

  return (
    <Tabs defaultValue="ringkasan" className="gap-6">
      {/* overflow-x-auto membuat overflow-y ikut auto, sehingga garis aktif
          tab (after: bottom -5px) memunculkan scrollbar vertikal bertombol.
          Sumbu Y dikunci dan scrollbar disembunyikan; tab tetap bisa digeser. */}
      {/* KD-17: tinggi sentuh 44px di ponsel, kembali 32px mulai sm. */}
      <TabsList className="w-full [scrollbar-width:none] justify-start overflow-x-auto overflow-y-hidden group-data-horizontal/tabs:h-auto sm:w-fit sm:group-data-horizontal/tabs:h-8 [&::-webkit-scrollbar]:hidden">
        <TabsTrigger value="ringkasan" className="min-h-11 gap-1.5 sm:min-h-0">
          <LayoutDashboardIcon className="size-3.5" />
          Ringkasan
        </TabsTrigger>
        <TabsTrigger value="analisis" className="min-h-11 gap-1.5 sm:min-h-0">
          <PieChartIcon className="size-3.5" />
          Analisis Keuangan
        </TabsTrigger>
        <TabsTrigger value="runway" className="min-h-11 gap-1.5 sm:min-h-0">
          <ActivityIcon className="size-3.5" />
          Runway &amp; Prediksi
        </TabsTrigger>
      </TabsList>

      {/* TAB 1: RINGKASAN */}
      <TabsContent
        value="ringkasan"
        className="zenith-enter flex flex-col gap-6"
      >
        <WarningList warnings={warnings.summary} />
        {/* Baris 1: Ringkasan AI (K9) + Kartu Kesehatan EKG */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <DashboardSummarySection
            directoryId={directoryId}
            initial={narratives.dashboard}
          />

          <EkgHealthCard
            status={analytics.healthStatus}
            ncfPercent={ncfPercent}
            isSaldoSekarat={analytics.isSaldoSekarat}
            sekaratReason={analytics.sekaratReason}
          />
        </div>

        {/* Baris 2: 4 KPI Bersih dengan Ikon & Animated Counter */}
        <div className="zenith-stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Pemasukan"
            value={<AnimatedRupiah value={analytics.totalIncome} />}
            hint={`Periode ${formatDateRange(analytics.periodStart, analytics.periodEnd)}`}
          />
          <StatCard
            label="Total Pengeluaran"
            value={<AnimatedRupiah value={analytics.totalExpense} />}
            hint={`Rata-rata ${formatRupiah(burnRate)} per hari`}
          />
          <StatCard
            variant="inverse"
            label="Saldo Saat Ini"
            value={<AnimatedRupiah value={analytics.currentBalance} />}
            hint={`Saldo awal ${formatRupiah(openingBalance)}`}
            info="Saldo awal ditambah pemasukan, dikurangi pengeluaran."
          />
          <RunwayCard
            runwayStatus={analytics.runwayStatus}
            runwayDays={runwayDays}
            regressionStatus={analytics.regressionStatus}
            depletionDate={analytics.depletionDate}
          />
        </div>

        {/* Baris 3: Grafik Tren & Alokasi */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <ExpenseTrendCard
            analytics={analytics}
            dailyExpenses={dailyExpenses}
            safeDailyLimit={safeLimit.dailyLimit}
          />
          <section className="bg-card border-border flex flex-col gap-4 rounded-xl border p-6">
            <div>
              <h2 className="text-base font-semibold">Alokasi Pengeluaran</h2>
              <p className="text-muted-foreground text-sm">
                Proporsi kategori Primer, Sekunder, dan Tersier.
              </p>
            </div>
            <AllocationChart
              expensePrimer={analytics.expensePrimer}
              expenseSekunder={analytics.expenseSekunder}
              expenseTersier={analytics.expenseTersier}
            />
          </section>
        </div>

        {/* Baris 4: Teaser Rekapitulasi Bulan Ini */}
        <MonthlyRecapTeaser
          latestMonth={latestMonth}
          boncos={boncos}
          safeLimit={safeLimit}
          burnRate={burnRate}
        />
      </TabsContent>

      {/* TAB 2: ANALISIS KEUANGAN */}
      <TabsContent
        value="analisis"
        className="zenith-enter flex flex-col gap-6"
      >
        <ScopeNarrativeSection
          directoryId={directoryId}
          scope="ANALISIS"
          initial={narratives.analisis}
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          <section className="bg-card border-border flex flex-col gap-5 rounded-xl border p-6">
            <div>
              <h2 className="text-base font-semibold">
                Rincian Kategori Pengeluaran
              </h2>
              <p className="text-muted-foreground text-sm">
                Perbandingan Primer, Sekunder, dan Tersier.
              </p>
            </div>
            <AllocationChart
              expensePrimer={analytics.expensePrimer}
              expenseSekunder={analytics.expenseSekunder}
              expenseTersier={analytics.expenseTersier}
              showLegend={false}
            />
            <AllocationBars
              expensePrimer={analytics.expensePrimer}
              expenseSekunder={analytics.expenseSekunder}
              expenseTersier={analytics.expenseTersier}
            />
          </section>

          <div className="flex flex-col gap-4">
            <section className="bg-card border-border flex flex-col gap-4 rounded-xl border p-6">
              <h2 className="text-base font-semibold">
                Komposisi Pemasukan (Internal vs Eksternal)
              </h2>
              {/* Rancangan 9: komposisi sebagai satu batang dua segmen.
                  Lebar hanya penyajian dari dua total yang sama. */}
              {totalInternal + totalExternal > 0 ? (
                <div
                  role="img"
                  aria-label={`Pemasukan internal ${formatRupiah(totalInternal)}, eksternal ${formatRupiah(totalExternal)}`}
                  className="bg-muted flex h-2.5 w-full overflow-hidden rounded-full"
                >
                  <span
                    className="bg-chart-1 h-full"
                    style={{
                      width: `${(totalInternal / (totalInternal + totalExternal)) * 100}%`,
                    }}
                  />
                  <span
                    className="bg-chart-3 h-full"
                    style={{
                      width: `${(totalExternal / (totalInternal + totalExternal)) * 100}%`,
                    }}
                  />
                </div>
              ) : null}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-muted-foreground flex items-center gap-2 text-sm">
                    <span
                      aria-hidden="true"
                      className="bg-chart-1 size-2.5 rounded-full"
                    />
                    Pemasukan Internal
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    <Rupiah value={totalInternal} />
                  </p>
                  <p className="text-muted-foreground text-sm">
                    Uang saku rutin atau kiriman
                  </p>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-muted-foreground flex items-center gap-2 text-sm">
                    <span
                      aria-hidden="true"
                      className="bg-chart-3 size-2.5 rounded-full"
                    />
                    Pemasukan Eksternal
                  </p>
                  <p className="mt-1 text-lg font-bold tabular-nums">
                    <Rupiah value={totalExternal} />
                  </p>
                  <p className="text-muted-foreground text-sm">
                    Honor, freelance, beasiswa
                  </p>
                </div>
              </div>
            </section>

            <section className="bg-card border-border flex flex-col gap-3 rounded-xl border p-6">
              <h2 className="text-base font-semibold">
                5 Pos Pengeluaran Terbesar
              </h2>
              {boncos.topItems.length === 0 ? (
                <p className="text-muted-foreground text-sm">
                  Belum ada transaksi pengeluaran.
                </p>
              ) : (
                <div className="space-y-4 text-sm">
                  {boncos.topItems.map((item, i) => {
                    const maxTotal = boncos.topItems[0]?.total ?? 1;
                    const widthPct = Math.max(
                      6,
                      Math.round((item.total / maxTotal) * 100),
                    );
                    return (
                      <div
                        key={`${item.tier}-${item.label}`}
                        className="space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {i + 1}. {item.label}
                            </p>
                            <p className="text-muted-foreground text-sm">
                              {EXPENSE_TIER_LABELS[item.tier]} · {item.count}{" "}
                              transaksi
                            </p>
                          </div>
                          <span className="font-semibold tabular-nums">
                            <Rupiah value={item.total} />
                          </span>
                        </div>
                        <div className="bg-muted h-2.5 w-full overflow-hidden rounded-full">
                          <div
                            className="bg-primary/80 h-full rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </TabsContent>

      {/* TAB 3: RUNWAY & PREDIKSI */}
      <TabsContent value="runway" className="zenith-enter flex flex-col gap-6">
        <ScopeNarrativeSection
          directoryId={directoryId}
          scope="RUNWAY"
          initial={narratives.runway}
          aside={<RiskChip level={risk} />}
        />
        <WarningList warnings={warnings.runway} />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <StatCard
            label="Saldo cukup untuk"
            value={runwayHeadline(analytics.runwayStatus, runwayDays)}
            hint={`Bila pengeluaran tetap ${formatRupiah(burnRate)} per hari`}
            info="Metode burn rate: saldo saat ini dibagi rata-rata pengeluaran harian."
          />
          <StatCard
            label="Perkiraan saldo habis"
            value={
              analytics.depletionDate
                ? formatLongDate(analytics.depletionDate)
                : REGRESSION_STATUS_LABELS[analytics.regressionStatus]
            }
            hint={
              analytics.slopeM !== null && analytics.interceptC !== null
                ? "Mengikuti arah pengeluaran harian Anda"
                : "Butuh minimal 3 hari pengeluaran berbeda."
            }
            info={
              analytics.slopeM !== null && analytics.interceptC !== null
                ? `Metode regresi linier. Persamaan tren: y = ${formatDecimal(analytics.slopeM, 1)}t + ${formatRupiah(Math.round(analytics.interceptC))}, dengan t hari ke berapa.`
                : "Metode regresi linier membutuhkan minimal 3 hari pengeluaran berbeda."
            }
          />
        </div>

        <RunwayTimelineBar
          markers={timelineMarkers}
          runwayLabel={runwayHeadline(analytics.runwayStatus, runwayDays)}
        />

        <ExpenseTrendCard
          analytics={analytics}
          dailyExpenses={dailyExpenses}
          safeDailyLimit={safeLimit.dailyLimit}
        />
      </TabsContent>
    </Tabs>
  );
}
