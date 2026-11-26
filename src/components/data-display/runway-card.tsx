import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

import { HORIZON_DAYS } from "@/lib/config/constants";
import type { RegressionStatus, RunwayStatus } from "@/lib/domain/enums";
import { formatLongDate } from "@/lib/format/date";
import { formatDecimal } from "@/lib/format/number";
import { cn } from "@/lib/utils";

// Runway ditampilkan satu desimal (PRD 7.8).
const RUNWAY_DECIMALS = 1;

type RunwayCardProps = {
  runwayStatus: RunwayStatus;
  /** R sudah dibulatkan (roundRunwayDays). */
  runwayDays: number | null;
  regressionStatus: RegressionStatus;
  depletionDate: string | null;
  /** Tautan "Lihat prediksi" ke halaman Runway. */
  href?: string;
  className?: string;
};

function runwayHeadline(status: RunwayStatus, days: number | null): string {
  if (status === "HABIS") return "Kas sudah habis";
  if (status === "TIDAK_TERHINGGA" || days === null) return "Tidak terhingga";
  return `${formatDecimal(days, RUNWAY_DECIMALS)} hari`;
}

function runwayNote(status: RunwayStatus): string | null {
  if (status === "NORMAL") return "Runway dengan pengeluaran rata-rata tetap";
  if (status === "TIDAK_TERHINGGA")
    return "Tidak ada pengeluaran pada periode data";
  return null;
}

function predictionText(
  status: RegressionStatus,
  date: string | null,
): string | null {
  switch (status) {
    case "DIPREDIKSI":
      return date ? `Prediksi tren (regresi): ${formatLongDate(date)}` : null;
    case "ESTIMASI_RATA_RATA":
      return date ? `Estimasi rata-rata: ${formatLongDate(date)}` : null;
    case "TIDAK_HABIS":
      return `Tidak diprediksi habis dalam ${HORIZON_DAYS} hari`;
    case "DATA_TIDAK_CUKUP":
      return "Data pengeluaran belum cukup untuk memprediksi tanggal habis";
    case "SUDAH_HABIS":
      return null;
  }
}

/** Kartu daya tahan keuangan: runway dan tanggal habis (PRD 5.3, 5.4). */
export function RunwayCard({
  runwayStatus,
  runwayDays,
  regressionStatus,
  depletionDate,
  href,
  className,
}: RunwayCardProps) {
  const note = runwayNote(runwayStatus);
  const prediction = predictionText(regressionStatus, depletionDate);
  return (
    <section
      className={cn(
        "bg-primary text-primary-foreground flex flex-col gap-3 rounded-xl p-6",
        className,
      )}
    >
      <h2 className="text-panel-muted-foreground text-[11px] font-semibold uppercase">
        Daya tahan keuangan
      </h2>
      <p className="text-[34px]/10 font-semibold">
        {runwayHeadline(runwayStatus, runwayDays)}
      </p>
      {note ? (
        <p className="text-panel-muted-foreground text-[13px]">{note}</p>
      ) : null}
      {prediction ? (
        <p className="text-sm font-semibold">{prediction}</p>
      ) : null}
      {href ? (
        <Link
          href={href}
          className="text-brand-accent mt-auto inline-flex w-fit items-center gap-1 rounded-sm pt-2 text-sm font-semibold hover:underline"
        >
          Lihat prediksi
          <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
        </Link>
      ) : null}
    </section>
  );
}
