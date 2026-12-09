import type { RiskLevel } from "@/lib/engine/risk";
import { RISK_LEVEL_LABELS } from "@/lib/format/labels";
import { cn } from "@/lib/utils";

// Warna mengikuti token status: risiko tinggi memakai warna KRITIS, sedang
// RAWAN, rendah SEHAT, agar maknanya sama dengan lencana kesehatan.
const STYLES: Record<RiskLevel, string> = {
  TINGGI: "bg-status-kritis-soft text-status-kritis",
  SEDANG: "bg-status-rawan-soft text-status-rawan",
  RENDAH: "bg-status-sehat-soft text-status-sehat",
};

/** Chip tingkat risiko saldo habis (docs/KEPUTUSAN.md K15). */
export function RiskChip({
  level,
  className,
}: {
  level: RiskLevel;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-md px-2.5 text-sm font-medium",
        STYLES[level],
        className,
      )}
    >
      Risiko saldo habis: {RISK_LEVEL_LABELS[level]}
    </span>
  );
}
