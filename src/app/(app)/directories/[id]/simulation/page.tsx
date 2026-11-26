import { notFound, redirect } from "next/navigation";

import { directoryCrumbs } from "@/app/_components/directories/directory-crumbs";
import { HeaderSection } from "@/app/_components/simulator/header-section";
import { SimulatorSection } from "@/app/_components/simulator/simulator-section";
import { SampleDataNotice } from "@/components/feedback/sample-data-notice";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { findSampleDirectory } from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type PageProps = { params: Promise<{ id: string }> };

// SEMENTARA (K-88): data dari src/lib/sample, tanpa simulation.save.
// Direktori kosong diarahkan ke impor (PRD 5.0, AC-01.16).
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
      <PageBreadcrumb items={directoryCrumbs(directory, "Simulasi Skenario")} />
      <HeaderSection directoryId={directory.id} />
      <SampleDataNotice />
      <SimulatorSection
        directoryName={directory.name}
        base={{
          totalIncome: analytics.totalIncome,
          totalExpense: analytics.totalExpense,
          expenseTersier: analytics.expenseTersier,
          currentBalance: analytics.currentBalance,
          dayCount: analytics.dayCount,
          healthStatus: analytics.healthStatus,
        }}
      />
    </div>
  );
}
