import { notFound } from "next/navigation";

import { directoryCrumbs } from "@/app/_components/directories/directory-crumbs";
import { HeaderSection } from "@/app/_components/upload/header-section";
import { ImportTabsSection } from "@/app/_components/upload/import-tabs-section";
import { PreparePanelSection } from "@/app/_components/upload/prepare-panel-section";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { PREVIEW_ROWS } from "@/lib/config/constants";
import { jakartaToday } from "@/lib/date/calendar";
import {
  findSampleDirectory,
  listSampleDirectoriesWithData,
} from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type PageProps = { params: Promise<{ id: string }> };

// SEMENTARA (K-88): direktori dan contoh hasil dari data contoh. Parsing,
// template, draf, dan penyimpanan dikerjakan WP-04.
export default async function Page({ params }: PageProps) {
  await requireSession();
  const { id } = await params;
  const directory = findSampleDirectory(id);
  if (!directory) notFound();

  const example = listSampleDirectoriesWithData()[0]?.dataset;
  if (!example) notFound();
  const { analytics } = example;

  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb items={directoryCrumbs(directory, "Impor Data")} />
      <HeaderSection />
      <ImportTabsSection
        hasData={directory.dataset !== null}
        // Hari ini pada zona Asia/Jakarta, dihitung sekali di server (V-03).
        today={jakartaToday(new Date())}
        sample={{
          fileName: example.fileName,
          rowCount: analytics.rowCount,
          periodStart: analytics.periodStart,
          periodEnd: analytics.periodEnd,
          previewRows: example.transactions.slice(0, PREVIEW_ROWS),
        }}
        panel={<PreparePanelSection />}
      />
    </div>
  );
}
