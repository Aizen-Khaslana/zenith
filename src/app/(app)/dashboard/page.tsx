import { FolderPlusIcon, LockIcon } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DashboardTabs } from "@/app/_components/dashboard/dashboard-tabs";
import { DirectoryBarSection } from "@/app/_components/dashboard/directory-bar-section";
import { HeaderSection } from "@/app/_components/dashboard/header-section";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { Button } from "@/components/ui/button";
import { computeMonthlyRecap, detectBoncos } from "@/lib/engine/boncos";
import { buildDailyExpenseSeries } from "@/lib/engine/regression";
import { computeSafeLimit } from "@/lib/engine/safe-limit";
import { requireSession } from "@/server/better-auth/require-session";
import { db } from "@/server/db";
import {
  getDirectoryDetail,
  listUserDirectories,
} from "@/server/services/directory-service";
import {
  buildTemplateNarrative,
  parseStructuredNarrative,
} from "@/server/services/narrative-template";

type DashboardPageProps = {
  searchParams: Promise<{ dir?: string | string[] }>;
};

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const session = await requireSession();
  const { dir } = await searchParams;

  const allDirs = await listUserDirectories(db, session.user.id);
  const withData = allDirs.filter((d) => d.batch !== null);

  const selectedSummary =
    typeof dir === "string"
      ? withData.find((d) => d.id === dir)
      : withData[0];

  if (typeof dir === "string" && !selectedSummary) {
    notFound();
  }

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
              Dashboard belum memiliki dataset aktif
            </h2>
            <p className="text-muted-foreground text-sm">
              Buat direktori dan masukkan data transaksi melalui Sheets atau
              unggah berkas CSV/Excel untuk membuka diagnosis arus kas, runway,
              dan prediksi.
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

  const detail = await getDirectoryDetail(
    db,
    session.user.id,
    selectedSummary.id,
  );
  if (!detail.batch || !detail.analytics) {
    notFound();
  }

  const engineTrx = detail.transactions.map((t) => ({
    date: t.trxDate,
    label: t.label,
    amount: t.amount,
    type: t.type,
    expense_tier: t.expenseTier,
    income_source: t.incomeSource,
  }));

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

  const narrative =
    parseStructuredNarrative(detail.aiFeedback?.narrative) ??
    buildTemplateNarrative(analytics, boncos, safeLimit);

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
      <DashboardTabs
        key={detail.directory.id}
        analytics={analytics}
        openingBalance={detail.batch.openingBalance}
        dailyExpenses={dailyExpenses}
        boncos={boncos}
        monthlyRecap={monthlyRecap}
        safeLimit={safeLimit}
        narrative={narrative}
      />
    </div>
  );
}
