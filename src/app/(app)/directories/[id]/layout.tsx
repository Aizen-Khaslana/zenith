import { notFound } from "next/navigation";

import { ActiveDirectorySetter } from "@/app/_components/directories/active-directory-setter";
import { findSampleDirectory } from "@/lib/sample/directories";
import { requireSession } from "@/server/better-auth/require-session";

type DirectoryLayoutProps = {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
};

// SEMENTARA (K-88): direktori dari data contoh. WP-04 memakai
// getOwnedDirectory lewat pemanggil tRPC server.
export default async function DirectoryLayout({
  children,
  params,
}: DirectoryLayoutProps) {
  await requireSession();
  const { id } = await params;
  const directory = findSampleDirectory(id);
  if (!directory) notFound();
  return (
    <>
      <ActiveDirectorySetter
        value={{
          id: directory.id,
          name: directory.name,
          hasData: directory.dataset !== null,
        }}
      />
      {children}
    </>
  );
}
