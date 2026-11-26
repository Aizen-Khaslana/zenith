import { StatusBadge } from "@/components/data-display/status-badge";
import type { HealthStatus } from "@/lib/domain/enums";
import { formatDateRange } from "@/lib/format/date";

type OverviewSectionProps = {
  name: string;
  periodStart: string;
  periodEnd: string;
  rowCount: number;
  healthStatus: HealthStatus;
};

/** Nama direktori, periode, jumlah transaksi, dan status (PRD 5.3). */
export function OverviewSection({
  name,
  periodStart,
  periodEnd,
  rowCount,
  healthStatus,
}: OverviewSectionProps) {
  return (
    <section className="bg-primary text-primary-foreground flex flex-col gap-4 rounded-xl p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
      <div className="flex min-w-0 flex-col gap-2">
        <h2 className="text-[28px]/9 font-semibold break-words sm:text-4xl/11">
          {name}
        </h2>
        <p className="text-brand-accent text-sm sm:text-base">
          {formatDateRange(periodStart, periodEnd)} · {rowCount} transaksi
        </p>
      </div>
      <StatusBadge
        status={healthStatus}
        className="h-8 self-start px-4 text-sm sm:self-end"
      />
    </section>
  );
}
