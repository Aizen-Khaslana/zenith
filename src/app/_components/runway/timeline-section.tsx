import { RunwayTimelineBar } from "@/components/data-display/runway-timeline-bar";
import { buildRunwayTimeline } from "@/components/data-display/runway-timeline";
import { runwayHeadline } from "@/components/data-display/runway-text";
import { roundRunwayDays } from "@/lib/engine/rounding";
import type { EngineResult } from "@/lib/engine/types";

/** Garis waktu "Seberapa jauh saldo Anda bertahan?" (desain 05). */
export function TimelineSection({ analytics }: { analytics: EngineResult }) {
  const markers = buildRunwayTimeline({
    periodEnd: analytics.periodEnd,
    runwayStatus: analytics.runwayStatus,
    runwayDays: analytics.runwayDays,
    regressionStatus: analytics.regressionStatus,
    depletionDate: analytics.depletionDate,
  });
  if (markers.length === 0) return null;
  return (
    <section className="bg-card text-card-foreground border-border flex flex-col gap-5 rounded-xl border p-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">
          Seberapa jauh saldo Anda bertahan?
        </h2>
        <p className="text-muted-foreground text-sm">
          Runway mengasumsikan pengeluaran rata-rata tetap, sedangkan regresi
          mengikuti kecenderungan pengeluaran.
        </p>
      </div>
      <RunwayTimelineBar
        markers={markers}
        runwayLabel={runwayHeadline(
          analytics.runwayStatus,
          roundRunwayDays(analytics),
        )}
      />
      <p className="text-muted-foreground text-xs">
        Penanda durasi runway dihitung dari rata-rata pengeluaran, bukan dari
        tanggal prediksi regresi.
      </p>
    </section>
  );
}
