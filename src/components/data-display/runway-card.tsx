import { ArrowUpRightIcon } from "lucide-react";
import Link from "next/link";

import type { RegressionStatus, RunwayStatus } from "@/lib/domain/enums";
import { cn } from "@/lib/utils";

import { predictionSentence, runwayHeadline } from "./runway-text";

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

/** Kartu daya tahan keuangan: runway dan tanggal habis (PRD 5.3, 5.4). */
export function RunwayCard({
  runwayStatus,
  runwayDays,
  regressionStatus,
  depletionDate,
  href,
  className,
}: RunwayCardProps) {
  const note =
    runwayStatus === "NORMAL"
      ? "Runway dengan pengeluaran rata-rata tetap"
      : null;
  const prediction = predictionSentence(regressionStatus, depletionDate);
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
