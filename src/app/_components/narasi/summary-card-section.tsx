import { SparklesIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

type SummaryCardSectionProps = {
  /** Lingkup ringkasan (PRD 5.6). */
  scope: "ANALISIS" | "SIMULASI";
};

const DESCRIPTIONS = {
  ANALISIS:
    "Penjelasan hasil analisis dan saran dalam bahasa yang mudah dipahami.",
  SIMULASI: "Penjelasan dan saran atas hasil simulasi target Anda.",
} as const;

/**
 * Card ringkasan AI (PRD 5.6). SEMENTARA (K-88): tombol Summarize nonaktif
 * sampai layanan ringkasan dibuat pada WP-08.
 */
export function SummaryCardSection({ scope }: SummaryCardSectionProps) {
  return (
    <section className="bg-card text-card-foreground border-border flex flex-col gap-4 rounded-xl border p-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-col gap-1.5">
        <h2 className="text-lg font-semibold">Ringkasan AI</h2>
        <p className="text-muted-foreground text-sm">{DESCRIPTIONS[scope]}</p>
        <p className="text-muted-foreground text-xs">
          Ringkasan belum tersedia pada versi ini.
        </p>
      </div>
      <Button type="button" disabled className="h-10 rounded-sm">
        <SparklesIcon aria-hidden="true" />
        Summarize
      </Button>
    </section>
  );
}
