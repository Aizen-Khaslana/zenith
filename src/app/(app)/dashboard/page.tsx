import { notFound } from "next/navigation";

import { ChartsSection } from "@/app/_components/dashboard/charts-section";
import { DirectoryBarSection } from "@/app/_components/dashboard/directory-bar-section";
import { EmptySection } from "@/app/_components/dashboard/empty-section";
import { HeaderSection } from "@/app/_components/dashboard/header-section";
import { InsightSection } from "@/app/_components/dashboard/insight-section";
import { SummarySection } from "@/app/_components/dashboard/summary-section";
import { SampleDataNotice } from "@/components/feedback/sample-data-notice";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import {
  latestImportedDirectory,
  listSampleDirectoriesWithData,
} from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type DashboardPageProps = {
  searchParams: Promise<{ dir?: string | string[] }>;
};

// SEMENTARA (K-88): data dari src/lib/sample. Diganti pemanggil tRPC saat
// router direktori dan dataset tersedia.
export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  const session = await requireSession();
  const { dir } = await searchParams;

  const withData = listSampleDirectoriesWithData();
  const selected =
    typeof dir === "string"
      ? withData.find((d) => d.id === dir)
      : latestImportedDirectory();
  // ?dir= yang tidak dikenal atau tidak berisi data: 404 (AC-02.10).
  if (typeof dir === "string" && !selected) notFound();

  const breadcrumb = <PageBreadcrumb items={[{ title: "Dashboard" }]} />;

  if (!selected?.dataset) {
    return (
      <div className="flex flex-col gap-7.5">
        {breadcrumb}
        <HeaderSection userName={session.user.name} createHref="/directories" />
        <EmptySection />
      </div>
    );
  }

  const { dataset } = selected;
  const { analytics } = dataset;

  return (
    <div className="flex flex-col gap-6">
      {breadcrumb}
      <HeaderSection
        userName={session.user.name}
        createHref={`/directories/${encodeURIComponent(selected.id)}/import`}
      />
      <SampleDataNotice />
      <DirectoryBarSection
        active={{
          id: selected.id,
          name: selected.name,
          periodStart: analytics.periodStart,
          periodEnd: analytics.periodEnd,
          rowCount: analytics.rowCount,
        }}
        options={withData.map((d) => ({ id: d.id, name: d.name }))}
      />
      <SummarySection
        analytics={analytics}
        openingBalance={dataset.openingBalance}
      />
      <ChartsSection
        analytics={analytics}
        dailyExpenses={dataset.dailyExpenses}
      />
      <InsightSection
        directory={selected}
        analytics={analytics}
        safeLimit={dataset.safeLimit}
      />
    </div>
  );
}
