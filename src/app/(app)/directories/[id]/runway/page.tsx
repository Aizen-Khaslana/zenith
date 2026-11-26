import { notFound, redirect } from "next/navigation";

import { directoryCrumbs } from "@/app/_components/directories/directory-crumbs";
import { PlaceholderSection } from "@/app/_components/placeholder/placeholder-section";
import { PageBreadcrumb } from "@/components/page-breadcrumb";
import { findSampleDirectory } from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type PageProps = { params: Promise<{ id: string }> };

// SEMENTARA (K-88): direktori dari data contoh. Direktori kosong diarahkan ke
// impor (PRD 5.0, AC-01.16). Isi halaman dibuat pada WP fiturnya.
export default async function Page({ params }: PageProps) {
  await requireSession();
  const { id } = await params;
  const directory = findSampleDirectory(id);
  if (!directory) notFound();
  if (!directory.dataset) {
    redirect(`/directories/${encodeURIComponent(directory.id)}/import`);
  }
  return (
    <>
      <PageBreadcrumb
        items={directoryCrumbs(directory, "Runway dan Prediksi")}
      />
      <PlaceholderSection title="Runway dan Prediksi" />
    </>
  );
}
