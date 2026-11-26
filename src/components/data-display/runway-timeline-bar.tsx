import { formatLongDate } from "@/lib/format/date";
import { cn } from "@/lib/utils";

import { type TimelineMarker } from "./runway-timeline";

const MARKER_STYLE: Record<
  TimelineMarker["kind"],
  { dot: string; text: string; caption: string }
> = {
  END_OF_DATA: { dot: "bg-primary", text: "", caption: "Akhir data" },
  RUNWAY: { dot: "bg-primary", text: "", caption: "Durasi runway" },
  REGRESSION: {
    dot: "bg-status-kritis",
    text: "text-status-kritis",
    caption: "Prediksi regresi",
  },
  AVERAGE_ESTIMATE: {
    dot: "bg-status-kritis",
    text: "text-status-kritis",
    caption: "Estimasi rata-rata",
  },
};

type RunwayTimelineBarProps = {
  markers: TimelineMarker[];
  /** Teks R yang sudah diformat, untuk penanda durasi runway. */
  runwayLabel: string;
};

/**
 * Garis waktu akhir data, tanggal habis, dan durasi runway (desain 05).
 * Label disusun berurutan di bawah garis agar tidak bertumpuk di 360 px.
 */
export function RunwayTimelineBar({
  markers,
  runwayLabel,
}: RunwayTimelineBarProps) {
  const filled = markers.find(
    (m) => m.kind === "REGRESSION" || m.kind === "AVERAGE_ESTIMATE",
  );
  return (
    <div className="flex flex-col gap-5">
      <div className="relative mx-2 h-3" aria-hidden="true">
        <div className="bg-accent absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full" />
        {filled ? (
          <div
            className="bg-chart-1 absolute top-1/2 left-0 h-1.5 -translate-y-1/2 rounded-full"
            style={{ width: `${filled.percent}%` }}
          />
        ) : null}
        {markers.map((m) => (
          <span
            key={m.kind}
            className={cn(
              "border-card absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2",
              MARKER_STYLE[m.kind].dot,
            )}
            style={{ left: `${m.percent}%` }}
          />
        ))}
      </div>
      <ol className="grid gap-4 sm:grid-cols-3">
        {markers.map((m) => {
          const style = MARKER_STYLE[m.kind];
          return (
            <li key={m.kind} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className={cn("mt-1.5 size-2 shrink-0 rounded-full", style.dot)}
              />
              <span className="flex flex-col">
                <span className={cn("text-sm font-semibold", style.text)}>
                  {m.date ? formatLongDate(m.date) : runwayLabel}
                </span>
                <span className="text-muted-foreground text-xs">
                  {style.caption}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
