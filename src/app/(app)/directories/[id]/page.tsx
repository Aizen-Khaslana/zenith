import { notFound, redirect } from "next/navigation";

import { findSampleDirectory } from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type PageProps = { params: Promise<{ id: string }> };

// Pengarah (PRD 5.0): berisi data ke analysis, kosong ke import.
// SEMENTARA (K-88): dari data contoh.
export default async function Page({ params }: PageProps) {
  await requireSession();
  const { id } = await params;
  const directory = findSampleDirectory(id);
  if (!directory) notFound();
  const base = `/directories/${encodeURIComponent(directory.id)}`;
  redirect(directory.dataset ? `${base}/analysis` : `${base}/import`);
}
