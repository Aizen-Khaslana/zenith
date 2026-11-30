"use client";

import { CheckIcon, ChevronDownIcon, FolderIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateRange } from "@/lib/format/date";

export type DirectoryOption = { id: string; name: string };

type DirectoryBarSectionProps = {
  active: DirectoryOption & {
    periodStart: string;
    periodEnd: string;
    rowCount: number;
  };
  /** Hanya direktori yang berisi data (PRD 5.3 langkah 2). Tanpa nilai: tanpa dropdown. */
  options?: DirectoryOption[];
  /** Pengganti teks periode dan jumlah transaksi. */
  detail?: string;
  /** Rute tujuan saat ganti direktori (default: pathname saat ini). */
  basePath?: string;
};

/** Bar direktori aktif dan dropdown Ganti direktori (PRD 5.3). */
export function DirectoryBarSection({
  active,
  options,
  detail,
  basePath,
}: DirectoryBarSectionProps) {
  const pathname = usePathname();
  const targetPath = basePath ?? pathname;
  return (
    <section className="bg-accent text-accent-foreground flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl px-5 py-4">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <FolderIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 font-semibold break-words">{active.name}</span>
        <span className="text-muted-foreground">
          {detail ??
            `${formatDateRange(active.periodStart, active.periodEnd)} · ${active.rowCount} transaksi`}
        </span>
      </div>
      {options ? (
        <DropdownMenu>
          <DropdownMenuTrigger className="hover:bg-background/60 focus-visible:ring-ring/50 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium outline-none focus-visible:ring-3">
            Ganti direktori
            <ChevronDownIcon aria-hidden="true" className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-56">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Direktori berisi data</DropdownMenuLabel>
              {options.map((option) => (
                <DropdownMenuItem
                  key={option.id}
                  render={
                    <Link
                      href={`${targetPath}?dir=${encodeURIComponent(option.id)}`}
                    />
                  }
                >
                  <span className="flex-1">{option.name}</span>
                  {option.id === active.id ? (
                    <CheckIcon aria-label="Terpilih" className="size-4" />
                  ) : null}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </section>
  );
}
