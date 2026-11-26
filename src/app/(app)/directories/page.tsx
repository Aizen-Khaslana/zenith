import { HeaderSection } from "@/app/_components/directories/header-section";
import { ListSection } from "@/app/_components/directories/list-section";
import { SampleDataNotice } from "@/components/feedback/sample-data-notice";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { listSampleDirectories } from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

// SEMENTARA (K-88): data dari src/lib/sample sampai router direktori tersedia.
export default async function DirectoriesPage() {
  await requireSession();
  const directories = listSampleDirectories().map((d) => ({
    id: d.id,
    name: d.name,
    updatedAt: d.updatedAt,
    healthStatus: d.dataset?.analytics.healthStatus ?? null,
  }));
  return (
    <div className="flex flex-col gap-6">
      <PageBreadcrumb items={[{ title: "Direktori Data" }]} />
      <HeaderSection />
      <SampleDataNotice />
      <ListSection directories={directories} />
    </div>
  );
}
