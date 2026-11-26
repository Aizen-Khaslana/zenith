import { notFound, redirect } from "next/navigation";

import { AllocationSection } from "@/app/_components/analysis/allocation-section";
import { HeaderSection } from "@/app/_components/analysis/header-section";
import { OverviewSection } from "@/app/_components/analysis/overview-section";
import { SummarySection } from "@/app/_components/analysis/summary-section";
import { directoryCrumbs } from "@/app/_components/directories/directory-crumbs";
import { directoryWarnings } from "@/app/_components/directories/directory-warnings";
import { SummaryCardSection } from "@/app/_components/narasi/summary-card-section";
import { ExpenseTrendCard } from "@/components/data-display/expense-trend-card";
import { SampleDataNotice } from "@/components/feedback/sample-data-notice";
import { WarningList } from "@/components/feedback/warning-list";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { jakartaToday } from "@/lib/date/calendar";
import { findSampleDirectory } from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type PageProps = { params: Promise<{ id: string }> };

// SEMENTARA (K-88): data dari src/lib/sample. Direktori kosong diarahkan ke
// impor (PRD 5.0, AC-01.16).
export default async function Page({ params }: PageProps) {
  await requireSession();
  const { id } = await params;
  const directory = findSampleDirectory(id);
  if (!directory) notFound();
  const { dataset } = directory;
  if (!dataset) {
    redirect(`/directories/${encodeURIComponent(directory.id)}/import`);
  }
  const { analytics } = dataset;

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb items={directoryCrumbs(directory, "Analisis Keuangan")} />
      <HeaderSection directoryId={directory.id} />
      <SampleDataNotice />
      <WarningList
        warnings={directoryWarnings(analytics, jakartaToday(new Date()))}
      />
      <OverviewSection
        name={directory.name}
        periodStart={analytics.periodStart}
        periodEnd={analytics.periodEnd}
        rowCount={analytics.rowCount}
        healthStatus={analytics.healthStatus}
      />
      <SummarySection
        analytics={analytics}
        openingBalance={dataset.openingBalance}
      />
      <AllocationSection analytics={analytics} />
      <ExpenseTrendCard
        analytics={analytics}
        dailyExpenses={dataset.dailyExpenses}
        title="Tren pengeluaran dan proyeksi"
      />
      <SummaryCardSection scope="ANALISIS" />
    </div>
  );
}
