// Skala sumbu Y grafik tren pengeluaran (KD-4, KD-21). Fungsi murni: hanya
// menentukan penyajian, nilai pengeluaran tidak diubah.

import {
  TREND_AXIS_HEADROOM,
  TREND_AXIS_MAX_INTERVALS,
  TREND_AXIS_PERCENTILE,
  TREND_AXIS_STEP_FACTORS,
  TREND_OUTLIER_RATIO,
} from "@/lib/config/display";

export type TrendAxis = {
  /** Batas atas sumbu. Batang di atasnya dipotong dan diberi label. */
  max: number;
  ticks: number[];
  /** true bila ada batang yang melampaui batas atas. */
  clipped: boolean;
};

const DECIMAL_BASE = 10;

/** Persentil nearest-rank dari nilai positif yang sudah diurutkan naik. */
function percentile(sorted: readonly number[], p: number): number {
  if (sorted.length === 0) return 0;
  const rank = Math.ceil(p * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1]!;
}

/** Langkah 1, 2, atau 5 kali pangkat sepuluh terkecil yang memuat top. */
export function niceStep(top: number, maxIntervals: number): number {
  if (!(top > 0)) return 1;
  const raw = top / maxIntervals;
  const magnitude = DECIMAL_BASE ** Math.floor(Math.log10(raw));
  for (const factor of TREND_AXIS_STEP_FACTORS) {
    if (factor * magnitude >= raw) return factor * magnitude;
  }
  return DECIMAL_BASE * magnitude;
}

/**
 * bars: pengeluaran harian (batang). lines: nilai garis tren, proyeksi, dan
 * batas aman yang harus selalu terlihat utuh.
 */
export function computeTrendAxis(
  bars: readonly number[],
  lines: readonly number[] = [],
): TrendAxis {
  const positives = bars.filter((v) => v > 0).sort((a, b) => a - b);
  const largestBar = positives[positives.length - 1] ?? 0;
  const typical = percentile(positives, TREND_AXIS_PERCENTILE);
  const largestLine = Math.max(0, ...lines.filter((v) => Number.isFinite(v)));

  const clipBars = typical > 0 && largestBar > typical * TREND_OUTLIER_RATIO;
  const barTop = clipBars ? typical * TREND_AXIS_HEADROOM : largestBar;
  const reference = Math.max(barTop, largestLine);

  const step = niceStep(reference, TREND_AXIS_MAX_INTERVALS);
  const intervals = Math.max(1, Math.ceil(reference / step));
  const max = intervals * step;
  const ticks = Array.from({ length: intervals + 1 }, (_, i) => i * step);
  return { max, ticks, clipped: largestBar > max };
}

export type ClipLabel = { index: number; text: string };

export type ClipLabelPlacement = {
  index: number;
  /** Perataan teks terhadap batang: start di tepi kiri, end di tepi kanan. */
  anchor: "start" | "middle" | "end";
  /** 0 tepat di atas batang, 1 satu baris lebih tinggi, dan seterusnya. */
  row: number;
};

export type ClipLabelLayout = {
  placements: ClipLabelPlacement[];
  /** Jumlah baris yang terpakai, untuk menyediakan ruang atas grafik. */
  rows: number;
};

type ClipLabelGeometry = {
  /** Jumlah titik data (batang) pada sumbu X. */
  count: number;
  /** Lebar area plot dalam piksel. */
  plotWidth: number;
  charWidth: number;
  minSpacing: number;
  maxRows: number;
};

/**
 * Posisi label batang terpotong (B2.1 T5). Label yang akan keluar dari tepi
 * kiri area plot (menabrak label sumbu Y) rata kiri pada batangnya; yang keluar
 * tepi kanan rata kanan. Label yang bertumpuk dinaikkan ke baris berikutnya.
 */
export function placeClipLabels(
  labels: readonly ClipLabel[],
  geometry: ClipLabelGeometry,
): ClipLabelLayout {
  const { count, plotWidth, charWidth, minSpacing, maxRows } = geometry;
  if (labels.length === 0 || count <= 0 || plotWidth <= 0) {
    return { placements: [], rows: 0 };
  }
  const slot = plotWidth / count;
  const rowEnds: number[] = [];
  const placements: ClipLabelPlacement[] = [];

  for (const label of [...labels].sort((a, b) => a.index - b.index)) {
    const center = (label.index + 0.5) * slot;
    const width = label.text.length * charWidth;
    let anchor: ClipLabelPlacement["anchor"] = "middle";
    let left = center - width / 2;
    if (left < 0) {
      anchor = "start";
      left = Math.max(0, center - slot / 2);
    } else if (center + width / 2 > plotWidth) {
      anchor = "end";
      left = Math.min(plotWidth, center + slot / 2) - width;
    }
    const right = left + width;

    let row = rowEnds.findIndex((end) => left >= end + minSpacing);
    if (row === -1) {
      row =
        rowEnds.length < maxRows
          ? rowEnds.length
          : rowEnds.indexOf(Math.min(...rowEnds));
    }
    rowEnds[row] = right;
    placements.push({ index: label.index, anchor, row });
  }
  return { placements, rows: rowEnds.length };
}
