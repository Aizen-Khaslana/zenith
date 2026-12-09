import type { HealthStatus } from "@/lib/domain/enums";
import { healthStatusBadgeLabel } from "@/lib/format/labels";
import { cn } from "@/lib/utils";

export type { HealthStatus };

const STYLES: Record<HealthStatus, { badge: string; dot: string }> = {
  HEALTHY: {
    badge: "bg-status-sehat-soft text-status-sehat",
    dot: "bg-status-sehat",
  },
  CAUTION: {
    badge: "bg-status-rawan-soft text-status-rawan",
    dot: "bg-status-rawan",
  },
  CRITICAL: {
    badge: "bg-status-kritis-soft text-status-kritis",
    dot: "bg-status-kritis",
  },
};

/** Lencana status kesehatan cashflow (PRD 7.2). Warna RAWAN dan KRITIS turunan (P9). */
export function StatusBadge({
  status,
  className,
}: {
  status: HealthStatus;
  className?: string;
}) {
  const style = STYLES[status];
  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold",
        style.badge,
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn("size-2 rounded-full", style.dot)}
      />
      {healthStatusBadgeLabel(status)}
    </span>
  );
}
