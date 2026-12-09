"use client";

import { SaldoSekaratBadge } from "@/components/data-display/saldo-sekarat-badge";
import { StatusBadge } from "@/components/data-display/status-badge";
import type { HealthStatus } from "@/lib/domain/enums";
import { HEALTH_STATUS_COLORS } from "@/lib/engine/constants";
import { formatPercent } from "@/lib/format/number";
import { cn } from "@/lib/utils";

type EkgHealthCardProps = {
  status: HealthStatus;
  ncfPercent: number | null;
  isSaldoSekarat: boolean;
  sekaratReason: string | null;
  className?: string;
};

/** Kartu status kesehatan bergaya EKG (sesuai desain Dashboard). */
export function EkgHealthCard({
  status,
  ncfPercent,
  isSaldoSekarat,
  sekaratReason,
  className,
}: EkgHealthCardProps) {
  const color = HEALTH_STATUS_COLORS[status];

  return (
    <section
      className={cn(
        "bg-card border-border flex flex-col justify-between gap-4 rounded-xl border p-6",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground flex items-center gap-2 text-[11px] font-semibold tracking-wide uppercase">
          <span className="relative flex size-2">
            <span
              className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60"
              style={{ backgroundColor: color }}
            />
            <span
              className="relative inline-flex size-2 rounded-full"
              style={{ backgroundColor: color }}
            />
          </span>
          Kesehatan Finansial
        </span>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <StatusBadge status={status} />
          {isSaldoSekarat ? <SaldoSekaratBadge reason={sekaratReason} /> : null}
        </div>
      </div>

      {/* Garis EKG SVG */}
      <svg
        aria-hidden="true"
        viewBox="0 0 260 56"
        className="h-14 w-full"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M2 30 H88 L98 20 L108 40 L118 10 L128 48 L138 24 L148 34 L156 30 H258"
          stroke={color}
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="zenith-ekg-path"
        />
      </svg>

      <div className="flex flex-col gap-1.5">
        <p className="text-foreground text-base font-semibold">
          {ncfPercent === null
            ? "NCF Ratio tidak tersedia"
            : `NCF Ratio ${formatPercent(ncfPercent)}`}
        </p>
        {isSaldoSekarat && sekaratReason ? (
          <p className="text-status-kritis text-xs font-medium">
            {sekaratReason} Status tetap mengikuti rasio arus kas.
          </p>
        ) : null}
      </div>
    </section>
  );
}
