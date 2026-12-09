// Penanda garis waktu "Seberapa jauh saldo Anda bertahan?" (desain 05).
// Fungsi murni. Posisi sebanding jumlah hari setelah D_max; penanda terjauh
// berada di 100%.

import { diffDays } from "@/lib/date/calendar";
import type { RegressionStatus, RunwayStatus } from "@/lib/domain/enums";

export type TimelineMarkerKind =
  "END_OF_DATA" | "RUNWAY" | "REGRESSION" | "AVERAGE_ESTIMATE";

export type TimelineMarker = {
  kind: TimelineMarkerKind;
  /** Hari setelah D_max. Runway memakai R mentah (tanpa pembulatan). */
  offsetDays: number;
  /** null untuk runway, karena R bukan tanggal. */
  date: string | null;
  percent: number;
};

type TimelineInput = {
  periodEnd: string;
  runwayStatus: RunwayStatus;
  runwayDays: number | null;
  regressionStatus: RegressionStatus;
  depletionDate: string | null;
};

const PERCENT = 100;

export function buildRunwayTimeline({
  periodEnd,
  runwayStatus,
  runwayDays,
  regressionStatus,
  depletionDate,
}: TimelineInput): TimelineMarker[] {
  const markers: Omit<TimelineMarker, "percent">[] = [
    { kind: "END_OF_DATA", offsetDays: 0, date: periodEnd },
  ];
  if (runwayStatus === "NORMAL" && runwayDays !== null && runwayDays > 0) {
    markers.push({ kind: "RUNWAY", offsetDays: runwayDays, date: null });
  }
  if (
    depletionDate &&
    (regressionStatus === "DIPREDIKSI" ||
      regressionStatus === "ESTIMASI_RATA_RATA")
  ) {
    markers.push({
      kind:
        regressionStatus === "DIPREDIKSI" ? "REGRESSION" : "AVERAGE_ESTIMATE",
      offsetDays: diffDays(depletionDate, periodEnd),
      date: depletionDate,
    });
  }
  const max = Math.max(...markers.map((m) => m.offsetDays));
  if (markers.length < 2 || max <= 0) return [];
  return markers
    .map((m, index) => ({ ...m, index }))
    .sort((a, b) => a.offsetDays - b.offsetDays || a.index - b.index)
    .map(({ index: _index, ...m }) => ({
      ...m,
      percent: (m.offsetDays / max) * PERCENT,
    }));
}

/**
 * Label boleh diletakkan tepat di bawah titiknya (KD-9) bila jarak antartitik
 * berurutan cukup lebar. Bila tidak, tampilan kembali ke susunan daftar.
 */
export function canAlignTimelineLabels(
  markers: readonly Pick<TimelineMarker, "percent">[],
  minGapPercent: number,
): boolean {
  if (markers.length < 2) return false;
  for (let i = 1; i < markers.length; i++) {
    if (markers[i]!.percent - markers[i - 1]!.percent < minGapPercent) {
      return false;
    }
  }
  return true;
}

/** Perataan label: titik di 0% rata kiri, di 100% rata kanan, lainnya tengah. */
export function timelineLabelAlign(
  percent: number,
): "start" | "center" | "end" {
  if (percent <= 0) return "start";
  if (percent >= PERCENT) return "end";
  return "center";
}
