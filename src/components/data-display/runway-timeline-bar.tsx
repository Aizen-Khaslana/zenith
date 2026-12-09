import { TIMELINE_LABEL_MIN_GAP_PERCENT } from "@/lib/config/display";
import { formatLongDate } from "@/lib/format/date";
import { cn } from "@/lib/utils";

import {
  canAlignTimelineLabels,
  timelineLabelAlign,
  type TimelineMarker,
} from "./runway-timeline";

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

const ALIGN_CLASS = {
  start: "",
  center: "-translate-x-1/2 text-center",
  end: "-translate-x-full text-right",
} as const;

function MarkerText({
  marker,
  runwayLabel,
  align = "start",
}: {
  marker: TimelineMarker;
  runwayLabel: string;
  align?: keyof typeof ALIGN_CLASS;
}) {
  const style = MARKER_STYLE[marker.kind];
  return (
    <span
      className={cn(
        "flex flex-col",
        align === "center" && "items-center",
        align === "end" && "items-end",
      )}
    >
      <span className={cn("text-sm font-semibold tabular-nums", style.text)}>
        {marker.date ? formatLongDate(marker.date) : runwayLabel}
      </span>
      <span className="text-muted-foreground text-sm">{style.caption}</span>
    </span>
  );
}

function MarkerLabel({
  marker,
  runwayLabel,
}: {
  marker: TimelineMarker;
  runwayLabel: string;
}) {
  return (
    <li className="flex items-start gap-2">
      <span
        aria-hidden="true"
        className={cn(
          "mt-1.5 size-2 shrink-0 rounded-full",
          MARKER_STYLE[marker.kind].dot,
        )}
      />
      <MarkerText marker={marker} runwayLabel={runwayLabel} />
    </li>
  );
}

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
  const aligned = canAlignTimelineLabels(
    markers,
    TIMELINE_LABEL_MIN_GAP_PERCENT,
  );
  const filled = markers.find(
    (m) => m.kind === "REGRESSION" || m.kind === "AVERAGE_ESTIMATE",
  );
  return (
    <div className="flex flex-col gap-4">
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
      {/* Ponsel dan titik rapat: daftar berurutan. Layar lebar dengan jarak
          cukup: label tepat di bawah titiknya (KD-9). */}
      <ol className={cn("grid gap-4 sm:grid-cols-3", aligned && "sm:hidden")}>
        {markers.map((m) => (
          <MarkerLabel key={m.kind} marker={m} runwayLabel={runwayLabel} />
        ))}
      </ol>
      {aligned ? (
        <ol className="relative mx-2 hidden h-14 sm:block">
          {markers.map((m) => {
            const align = timelineLabelAlign(m.percent);
            return (
              <li
                key={m.kind}
                className={cn(
                  "absolute top-0 flex max-w-[34%]",
                  ALIGN_CLASS[align],
                )}
                style={{ left: `${m.percent}%` }}
              >
                <MarkerText
                  marker={m}
                  runwayLabel={runwayLabel}
                  align={align}
                />
              </li>
            );
          })}
        </ol>
      ) : null}
    </div>
  );
}
