import { FlaskConicalIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Penanda halaman yang memakai data contoh (K-88). Dihapus saat halaman
 * memakai data pengguna dari server.
 */
export function SampleDataNotice({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "bg-secondary text-secondary-foreground border-border inline-flex w-fit max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border px-3 py-1.5 text-xs",
        className,
      )}
    >
      <FlaskConicalIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <strong className="font-semibold">Data contoh</strong>
      <span className="text-muted-foreground">
        Angka di halaman ini berasal dari data uji, bukan data Anda.
      </span>
    </p>
  );
}
