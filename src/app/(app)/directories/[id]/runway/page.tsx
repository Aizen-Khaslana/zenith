import { notFound, redirect } from "next/navigation";

import { DirectoryBarSection } from "@/app/_components/dashboard/directory-bar-section";
import { directoryCrumbs } from "@/app/_components/directories/directory-crumbs";
import { directoryWarnings } from "@/app/_components/directories/directory-warnings";
import { HeaderSection } from "@/app/_components/runway/header-section";
import { MethodSection } from "@/app/_components/runway/method-section";
import { MetricsSection } from "@/app/_components/runway/metrics-section";
import { TimelineSection } from "@/app/_components/runway/timeline-section";
import { TrendSection } from "@/app/_components/runway/trend-section";
import { SampleDataNotice } from "@/components/feedback/sample-data-notice";
import { WarningList } from "@/components/feedback/warning-list";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { jakartaToday } from "@/lib/date/calendar";
import { formatLongDate } from "@/lib/format/date";
import { formatRupiah } from "@/lib/format/rupiah";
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
      <PageBreadcrumb
        items={directoryCrumbs(directory, "Runway dan Prediksi")}
      />
      <HeaderSection directoryId={directory.id} />
      <SampleDataNotice />
      <WarningList
        warnings={directoryWarnings(analytics, jakartaToday(new Date()), {
          includeTrend: true,
        })}
      />
      <DirectoryBarSection
        active={{
          id: directory.id,
          name: directory.name,
          periodStart: analytics.periodStart,
          periodEnd: analytics.periodEnd,
          rowCount: analytics.rowCount,
        }}
        detail={`Saldo ${formatRupiah(analytics.currentBalance)} · Data hingga ${formatLongDate(analytics.periodEnd)}`}
      />
      <MetricsSection analytics={analytics} />
      <TimelineSection analytics={analytics} />
      <MethodSection analytics={analytics} />
      <TrendSection
        analytics={analytics}
        dailyExpenses={dataset.dailyExpenses}
      />
    </div>
  );
}
