import { AlertTriangleIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export const SALDO_SEKARAT_LABEL = "Saldo menipis";

/**
 * Lencana indikator Saldo Sekarat (docs/KEPUTUSAN.md K1). Ditampilkan di
 * samping status kesehatan dan tidak mengubah status. Alasan ditampilkan
 * sebagai teks bila `showReason`, selain itu sebagai tooltip bawaan browser.
 */
export function SaldoSekaratBadge({
  reason,
  showReason = false,
  className,
}: {
  reason: string | null;
  showReason?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex flex-col gap-1", className)}>
      <span
        title={reason ?? undefined}
        className="bg-status-kritis-soft text-status-kritis inline-flex h-7 w-fit items-center gap-1.5 rounded-full px-3 text-xs font-semibold"
      >
        <AlertTriangleIcon aria-hidden="true" className="size-3.5 shrink-0" />
        {SALDO_SEKARAT_LABEL}
      </span>
      {showReason && reason ? (
        <span className="text-status-kritis text-xs">{reason}</span>
      ) : null}
    </span>
  );
}
