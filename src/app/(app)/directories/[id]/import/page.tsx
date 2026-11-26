import { notFound } from "next/navigation";

import { directoryCrumbs } from "@/app/_components/directories/directory-crumbs";
import { PlaceholderSection } from "@/app/_components/placeholder/placeholder-section";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { findSampleDirectory } from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type PageProps = { params: Promise<{ id: string }> };

// SEMENTARA (K-88): direktori dari data contoh. Halaman impor dibuat WP-04.
export default async function Page({ params }: PageProps) {
  await requireSession();
  const { id } = await params;
  const directory = findSampleDirectory(id);
  if (!directory) notFound();
  return (
    <>
      <PageBreadcrumb items={directoryCrumbs(directory, "Impor Data")} />
      <PlaceholderSection title="Impor data" />
    </>
  );
}
