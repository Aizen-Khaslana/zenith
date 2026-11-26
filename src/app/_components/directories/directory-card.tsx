import { FolderIcon } from "lucide-react";
import Link from "next/link";

import { StatusBadge } from "@/components/data-display/status-badge";
import type { HealthStatus } from "@/lib/domain/enums";
import { formatLongDate } from "@/lib/format/date";

export type DirectoryCardData = {
  id: string;
  name: string;
  updatedAt: string;
  /** null bila direktori belum berisi data. */
  healthStatus: HealthStatus | null;
};

/**
 * Kartu direktori: nama, status atau "Belum ada data", dan tanggal diperbarui
 * (PRD 5.2, 10.4 butir 8). Menu titik tiga dipasang WP-09 (10.4 butir 9).
 */
export function DirectoryCard({ directory }: { directory: DirectoryCardData }) {
  return (
    <Link
      href={`/directories/${encodeURIComponent(directory.id)}`}
      className="bg-card text-card-foreground border-border hover:border-ring/60 focus-visible:ring-ring/50 flex min-w-0 items-start gap-4 rounded-xl border p-5 transition-colors outline-none focus-visible:ring-3 sm:p-6"
    >
      <FolderIcon
        aria-hidden="true"
        className="text-accent-foreground size-9 shrink-0 stroke-[1.5]"
      />
      <span className="flex min-w-0 flex-col gap-2">
        <span className="text-base font-medium break-words">
          {directory.name}
        </span>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
          {directory.healthStatus ? (
            <StatusBadge status={directory.healthStatus} />
          ) : (
            <span className="text-muted-foreground font-medium">
              Belum ada data
            </span>
          )}
          <span className="text-muted-foreground">
            Diperbarui {formatLongDate(directory.updatedAt)}
          </span>
        </span>
      </span>
    </Link>
  );
}
