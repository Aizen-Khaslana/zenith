import { FolderPlusIcon, LockIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DashboardTabs } from "@/app/_components/dashboard/dashboard-tabs";
import { AiConsentProvider } from "@/app/_components/narasi/ai-consent";
import { DirectoryBarSection } from "@/app/_components/dashboard/directory-bar-section";
import { HeaderSection } from "@/app/_components/dashboard/header-section";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { Button } from "@/components/ui/button";
import { computeMonthlyRecap, detectBoncos } from "@/lib/engine/boncos";
import { buildDailyExpenseSeries } from "@/lib/engine/regression";
import { computeRiskLevel } from "@/lib/engine/risk";
import { computeSafeLimit } from "@/lib/engine/safe-limit";
import { jakartaToday } from "@/lib/date/calendar";
import { requireSession } from "@/server/better-auth/require-session";
import type { NarrativeView } from "@/server/services/narrative-service";
import { toEngineTransactions } from "@/server/services/analytics-reader";
import { api } from "@/trpc/server";

import {
  directoriesWithData,
  pickActiveDirectory,
} from "@/app/_components/dashboard/active-directory";
import { dashboardWarnings } from "@/app/_components/dashboard/dashboard-warnings";

type DashboardPageProps = {
  searchParams: Promise<{ dir?: string | string[] }>;
};

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const session = await requireSession();
  const { dir } = await searchParams;

  const withData = directoriesWithData(await api.directory.list());
  const { selected: selectedSummary, invalid } = pickActiveDirectory(
    withData,
    dir,
  );
  if (invalid) notFound();

  const breadcrumb = <PageBreadcrumb items={[{ title: "Dashboard" }]} />;

  if (!selectedSummary) {
    return (
      <div className="flex flex-col gap-6">
        {breadcrumb}
        <HeaderSection userName={session.user.name} />
        <section className="bg-card border-border flex flex-col items-center gap-4 rounded-xl border px-6 py-14 text-center">
          <div className="bg-muted flex size-12 items-center justify-center rounded-full">
            <LockIcon className="text-muted-foreground size-5" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h2 className="text-lg font-semibold">
              Dashboard belum memiliki direktori berisi data
            </h2>
            <p className="text-muted-foreground text-sm">
              Buat direktori, lalu isi data transaksi secara manual atau unggah
              berkas CSV/Excel untuk membuka diagnosis arus kas, runway, dan
              prediksi.
            </p>
          </div>
          <Button
            nativeButton={false}
            render={<Link href="/direktori-data" />}
            className="gap-2 rounded-sm"
          >
            <FolderPlusIcon className="size-4" />
            Buka Direktori Data
          </Button>
        </section>
      </div>
    );
  }

  const detail = await api.directory.get({ id: selectedSummary.id });
  if (!detail.batch || !detail.analytics) {
    notFound();
  }

  const engineTrx = toEngineTransactions(detail.transactions);

  const analytics = {
    ...detail.analytics,
    rowCount: detail.batch.rowCount,
    periodStart: detail.batch.periodStart,
    periodEnd: detail.batch.periodEnd,
    dayCount: detail.batch.dayCount,
    activeDayCount: detail.batch.activeDayCount,
  };

  const dailyExpenses = buildDailyExpenseSeries(
    engineTrx,
    detail.batch.periodStart,
    detail.batch.dayCount,
  ).map((p) => ({ date: p.date, amount: p.amount }));

  const boncos = detectBoncos(engineTrx);
  const monthlyRecap = computeMonthlyRecap(engineTrx);
  const safeLimit = computeSafeLimit({
    periodEnd: analytics.periodEnd,
    currentBalance: analytics.currentBalance,
    totalExpense: analytics.totalExpense,
    expensePrimer: analytics.expensePrimer,
    expenseSekunder: analytics.expenseSekunder,
    expenseTersier: analytics.expenseTersier,
  });

  const risk = computeRiskLevel({
    runwayStatus: analytics.runwayStatus,
    runwayDays: analytics.runwayDays,
    currentBalance: analytics.currentBalance,
    remainingDays: safeLimit.remainingDays,
  });

  // Narasi tersimpan atau template; Gemini hanya dipanggil dari klien (K9).
  const directoryId = detail.directory.id;
  const [dashboardNarrative, analisisNarrative, runwayNarrative, consent] =
    await Promise.all([
      api.narrative.get({ directoryId, scope: "DASHBOARD" }),
      api.narrative.get({ directoryId, scope: "ANALISIS" }),
      api.narrative.get({ directoryId, scope: "RUNWAY" }),
      api.account.getAiConsent(),
    ]);

  return (
    <div className="flex flex-col gap-6">
      {breadcrumb}
      <HeaderSection userName={session.user.name} />
      <DirectoryBarSection
        active={{
          id: detail.directory.id,
          name: detail.directory.name,
          periodStart: detail.batch.periodStart,
          periodEnd: detail.batch.periodEnd,
          rowCount: detail.batch.rowCount,
        }}
        options={withData.map((d) => ({ id: d.id, name: d.name }))}
      />
      <AiConsentProvider
        initialConsent={consent.consent}
        available={consent.available}
      >
        <DashboardTabs
          key={detail.directory.id}
          directoryId={directoryId}
          risk={risk}
          narratives={{
            dashboard: dashboardNarrative as NarrativeView<"DASHBOARD">,
            analisis: analisisNarrative as NarrativeView<"ANALISIS">,
            runway: runwayNarrative as NarrativeView<"RUNWAY">,
          }}
          analytics={analytics}
          openingBalance={detail.batch.openingBalance}
          dailyExpenses={dailyExpenses}
          boncos={boncos}
          monthlyRecap={monthlyRecap}
          safeLimit={safeLimit}
          warnings={dashboardWarnings(analytics, jakartaToday(new Date()))}
        />
      </AiConsentProvider>
    </div>
  );
}
