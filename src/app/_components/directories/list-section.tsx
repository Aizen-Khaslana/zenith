import { FolderPlusIcon } from "lucide-react";

import { EmptyState } from "@/components/feedback/empty-state";

import { CreateDirectoryDialog } from "./create-directory-dialog";
import { DirectoryCard, type DirectoryCardData } from "./directory-card";

/** Daftar kartu direktori, urut dari yang terbaru (PRD 5.2). */
export function ListSection({
  directories,
}: {
  directories: DirectoryCardData[];
}) {
  if (directories.length === 0) {
    return (
      <EmptyState
        icon={FolderPlusIcon}
        title="Belum ada direktori"
        description="Buat direktori untuk mengelompokkan data transaksi Anda."
        action={<CreateDirectoryDialog />}
      />
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {directories.map((directory) => (
        <li key={directory.id} className="min-w-0">
          <DirectoryCard directory={directory} />
        </li>
      ))}
    </ul>
  );
}
