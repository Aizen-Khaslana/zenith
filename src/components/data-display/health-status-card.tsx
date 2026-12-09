import type { HealthStatus } from "@/lib/domain/enums";
import { healthStatusBadgeLabel } from "@/lib/format/labels";
import { formatPercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";

import { StatCard } from "./stat-card";

const STATUS_TEXT: Record<HealthStatus, string> = {
  HEALTHY: "text-status-sehat",
  CAUTION: "text-status-rawan",
  CRITICAL: "text-status-kritis",
};

type HealthStatusCardProps = {
  status: HealthStatus;
  /** NCF dalam persen, sudah dipotong (roundNcfPercent). null bila I_total = 0. */
  ncfPercent: number | null;
  className?: string;
};

/** Kartu status kesehatan arus kas (PRD 7.2, AC-02.1, AC-02.3). */
export function HealthStatusCard({
  status,
  ncfPercent,
  className,
}: HealthStatusCardProps) {
  return (
    <StatCard
      variant="soft"
      label="Kesehatan arus kas"
      value={
        <span className={STATUS_TEXT[status]}>
          {healthStatusBadgeLabel(status)}
        </span>
      }
      hint={
        ncfPercent === null ? (
          <>
            Rasio arus kas bersih tidak tersedia. Tidak ada pemasukan pada
            periode data.
          </>
        ) : (
          <>Rasio arus kas bersih {formatPercent(ncfPercent)}</>
        )
      }
      className={cn(className)}
    />
  );
}
