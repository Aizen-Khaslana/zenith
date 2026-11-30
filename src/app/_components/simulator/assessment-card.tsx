import {
  CircleCheckIcon,
  CircleXIcon,
  TriangleAlertIcon,
  type LucideIcon,
} from "lucide-react";

import type { HealthStatus } from "@/lib/domain/enums";
import { cn } from "@/lib/utils";

import type { Assessment } from "./simulation-view";

const TONE: Record<HealthStatus, { box: string; icon: LucideIcon }> = {
  HEALTHY: {
    box: "bg-status-sehat-soft text-status-sehat border-status-sehat/30",
    icon: CircleCheckIcon,
  },
  CAUTION: {
    box: "bg-status-rawan-soft text-status-rawan border-status-rawan/30",
    icon: TriangleAlertIcon,
  },
  CRITICAL: {
    box: "bg-status-kritis-soft text-status-kritis border-status-kritis/30",
    icon: CircleXIcon,
  },
};

type AssessmentCardProps = {
  assessment: Assessment;
  /** Ringkasan target, contoh "Laptop · Rp3.000.000 dalam 60 hari". */
  summary: string;
};

/**
 * Card penilaian hijau, kuning, atau merah (PRD 5.5 butir 3). Hasil selalu
 * berlabel teks dan ikon, tidak hanya warna.
 */
export function AssessmentCard({ assessment, summary }: AssessmentCardProps) {
  const tone = TONE[assessment.tone];
  const Icon = tone.icon;
  return (
    <section
      className={cn("flex flex-col gap-4 rounded-xl border p-6", tone.box)}
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-[11px] font-semibold uppercase">Penilaian</h2>
        <p className="flex items-center gap-2 text-2xl font-semibold">
          <Icon aria-hidden="true" className="size-6 shrink-0" />
          {assessment.label}
        </p>
        <p className="text-foreground text-sm break-words">{summary}</p>
      </div>
      <ul className="text-foreground flex flex-col gap-2 text-sm">
        {assessment.lines.map((line) => (
          <li key={line} className="tabular-nums">
            {line}
          </li>
        ))}
      </ul>
    </section>
  );
}
