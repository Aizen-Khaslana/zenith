"use client";

import { useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  LabelList,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from "recharts";

import {
  CLIP_LABEL_CHAR_PX,
  CLIP_LABEL_GAP_PX,
  CLIP_LABEL_LINE_PX,
  CLIP_LABEL_MAX_ROWS,
  CLIP_LABEL_MIN_SPACING_PX,
  TREND_CHART_BASE_TOP_MARGIN_PX,
  TREND_CHART_RIGHT_MARGIN_PX,
  TREND_Y_AXIS_WIDTH_PX,
} from "@/lib/config/display";
import { formatLongDate, formatShortDate } from "@/lib/format/date";
import { formatRupiah, formatRupiahAxis } from "@/lib/format/rupiah";
import { cn } from "@/lib/utils";

import { computeTrendAxis, placeClipLabels } from "./trend-axis";
import { type TrendPoint } from "./trend-series";

type ExpenseTrendChartProps = {
  /** Dari buildTrendSeries. */
  points: TrendPoint[];
  /** Penanda tanggal habis. null bila tidak ada tanggal (PRD 7.4). */
  depletionDate: string | null;
  /** Batas aman harian. null: garis tidak digambar (Rancangan 11). */
  safeDailyLimit?: number | null;
  className?: string;
};

const AXIS_TICK = { fontSize: 12, fill: "var(--color-muted-foreground)" };

// K-90: tiap garis dibedakan oleh warna dan bentuk sekaligus, sehingga tetap
// terbaca tanpa membedakan warna. Legenda memakai gaya yang sama persis.
type SeriesKey = "actual" | "trend" | "projection";
type SeriesStyle = {
  key: SeriesKey;
  label: string;
  /** Kelas warna untuk contoh garis di legenda (currentColor). */
  swatch: string;
  stroke: string;
  strokeWidth: number;
  dash?: string;
  dot: boolean;
  square?: boolean;
};

const SERIES: readonly SeriesStyle[] = [
  {
    key: "actual",
    label: "Pengeluaran harian",
    swatch: "text-chart-2",
    stroke: "var(--color-chart-2)",
    strokeWidth: 1.5,
    dot: false,
    // KD-4: data ini digambar sebagai batang, legendanya kotak.
    square: true,
  },
  {
    key: "trend",
    label: "Tren regresi",
    swatch: "text-chart-1",
    stroke: "var(--color-chart-1)",
    strokeWidth: 3,
    dot: false,
  },
  {
    key: "projection",
    label: "Proyeksi",
    swatch: "text-chart-1",
    stroke: "var(--color-chart-1)",
    strokeWidth: 2.5,
    dash: "6 4",
    dot: false,
  },
];

const DEPLETION_STROKE = "var(--color-status-kritis)";
const SAFE_LIMIT_STROKE = "var(--color-status-sehat)";
const SAFE_LIMIT_DASH = "6 3";
const CLIP_LABEL_STYLE = { fontSize: 12, fontWeight: 600 };
const DEPLETION_DASH = "3 3";
const DOT_RADIUS = 3;

/** Contoh garis legenda: bentuk sama dengan garis pada grafik. */
function LegendSwatch({
  strokeWidth,
  dash,
  dot,
  square = false,
  vertical = false,
}: {
  strokeWidth: number;
  dash?: string;
  dot?: boolean;
  square?: boolean;
  vertical?: boolean;
}) {
  return (
    <svg aria-hidden="true" width="24" height="12" className="shrink-0">
      {square ? (
        <rect x="6" y="0" width="12" height="12" rx="2" fill="currentColor" />
      ) : vertical ? (
        <line
          x1="12"
          y1="0"
          x2="12"
          y2="12"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={dash}
        />
      ) : (
        <line
          x1="1"
          y1="6"
          x2="23"
          y2="6"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={dash}
        />
      )}
      {dot ? (
        <circle
          cx="12"
          cy="6"
          r={DOT_RADIUS}
          fill="var(--color-card)"
          stroke="currentColor"
          strokeWidth={strokeWidth}
        />
      ) : null}
    </svg>
  );
}

function ChartTooltip({
  active,
  payload,
  label,
}: TooltipContentProps<TooltipValueType, string | number>) {
  if (!active || !payload?.length || typeof label !== "string") return null;
  const rows = payload.filter(
    (p) => typeof p.value === "number" && p.dataKey !== undefined,
  );
  if (rows.length === 0) return null;
  return (
    <div className="bg-popover text-popover-foreground border-border rounded-md border px-3 py-2 text-sm shadow-sm">
      <p className="mb-1 font-semibold">{formatLongDate(label)}</p>
      {rows.map((p) => {
        // Batang yang dipotong (KD-4) memakai nilai asli dari titik data.
        const key = p.dataKey === "bar" ? "actual" : p.dataKey;
        const series = SERIES.find((s) => s.key === key);
        const point = p.payload as Partial<TrendPoint> | undefined;
        const value =
          key === "actual" && typeof point?.actual === "number"
            ? point.actual
            : Number(p.value);
        return (
          <p key={String(p.dataKey)} className="tabular-nums">
            {series?.label}: {formatRupiah(Math.round(value))}
          </p>
        );
      })}
    </div>
  );
}

/**
 * Line Chart pengeluaran harian dengan garis regresi, proyeksi, dan penanda
 * tanggal habis (PRD 5.4, K-90). Dipakai Dashboard dan halaman Runway.
 */
export function ExpenseTrendChart({
  points,
  depletionDate,
  safeDailyLimit = null,
  className,
}: ExpenseTrendChartProps) {
  const [chartWidth, setChartWidth] = useState(0);
  const visible = SERIES.filter((s) => points.some((p) => p[s.key] !== null));
  const axis = computeTrendAxis(
    points.map((p) => p.actual ?? 0),
    [
      ...points.flatMap((p) => [p.trend ?? 0, p.projection ?? 0]),
      ...(safeDailyLimit !== null ? [safeDailyLimit] : []),
    ],
  );
  // Batang di atas batas sumbu digambar setinggi batas, nilai asli di label.
  const data = points.map((p) => ({
    ...p,
    bar: p.actual === null ? null : Math.min(p.actual, axis.max),
  }));
  // B2.1 T5: posisi label batang terpotong dihitung fungsi murni dari lebar
  // area plot, agar berjarak dari batang dan tidak saling menimpa.
  const clipLabels = points.flatMap((p, index) =>
    p.actual !== null && p.actual > axis.max
      ? [{ index, text: formatRupiahAxis(p.actual) }]
      : [],
  );
  const layout = placeClipLabels(clipLabels, {
    count: points.length,
    plotWidth: Math.max(
      0,
      chartWidth - TREND_Y_AXIS_WIDTH_PX - TREND_CHART_RIGHT_MARGIN_PX,
    ),
    charWidth: CLIP_LABEL_CHAR_PX,
    minSpacing: CLIP_LABEL_MIN_SPACING_PX,
    maxRows: CLIP_LABEL_MAX_ROWS,
  });
  const placementByIndex = new Map(layout.placements.map((p) => [p.index, p]));
  const topMargin =
    TREND_CHART_BASE_TOP_MARGIN_PX +
    (layout.rows > 0
      ? CLIP_LABEL_GAP_PX + layout.rows * CLIP_LABEL_LINE_PX
      : 0);
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      {/* KD-1: tanggal habis tidak diulang di legenda; labelnya ada di grafik. */}
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {visible.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className={s.swatch}>
              <LegendSwatch
                strokeWidth={s.strokeWidth}
                dash={s.dash}
                dot={s.dot}
                square={s.square}
              />
            </span>
            {s.label}
          </li>
        ))}
        {safeDailyLimit !== null ? (
          <li className="flex items-center gap-2">
            <span className="text-status-sehat">
              <LegendSwatch strokeWidth={1.5} dash={SAFE_LIMIT_DASH} />
            </span>
            Batas aman {formatRupiah(safeDailyLimit)} per hari
          </li>
        ) : null}
      </ul>
      {axis.clipped ? (
        <p className="text-muted-foreground text-sm">
          Batang yang melewati batas atas grafik dipotong. Nilai aslinya
          tertulis di atas batang.
        </p>
      ) : null}
      <div className="h-60 w-full">
        <ResponsiveContainer
          width="100%"
          height="100%"
          onResize={(width) => setChartWidth(width)}
        >
          <ComposedChart
            data={data}
            margin={{
              top: topMargin,
              right: TREND_CHART_RIGHT_MARGIN_PX,
              bottom: 0,
              left: 0,
            }}
          >
            <CartesianGrid vertical={false} stroke="var(--color-border)" />
            <XAxis
              dataKey="date"
              tickFormatter={formatShortDate}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              domain={[0, axis.max]}
              ticks={axis.ticks}
              allowDataOverflow
              tickFormatter={formatRupiahAxis}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={TREND_Y_AXIS_WIDTH_PX}
            />
            <Tooltip
              content={ChartTooltip}
              cursor={{ fill: "var(--color-muted)", opacity: 0.35 }}
            />
            {visible.some((s) => s.key === "actual") ? (
              <Bar
                dataKey="bar"
                fill="var(--color-chart-2)"
                radius={[4, 4, 0, 0]}
                maxBarSize={20}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="actual"
                  content={(props) => {
                    const { x, y, width, index, value } = props as {
                      x?: number | string;
                      y?: number | string;
                      width?: number | string;
                      index?: number;
                      value?: unknown;
                    };
                    const place =
                      index === undefined
                        ? undefined
                        : placementByIndex.get(index);
                    if (!place || typeof value !== "number") return null;
                    const left = Number(x ?? 0);
                    const barWidth = Number(width ?? 0);
                    const textX =
                      place.anchor === "start"
                        ? left
                        : place.anchor === "end"
                          ? left + barWidth
                          : left + barWidth / 2;
                    const textY =
                      Number(y ?? 0) -
                      CLIP_LABEL_GAP_PX -
                      place.row * CLIP_LABEL_LINE_PX;
                    return (
                      <text
                        x={textX}
                        y={textY}
                        textAnchor={place.anchor}
                        fill="var(--color-foreground)"
                        style={CLIP_LABEL_STYLE}
                      >
                        {formatRupiahAxis(value)}
                      </text>
                    );
                  }}
                />
              </Bar>
            ) : null}
            {visible
              .filter((s) => s.key !== "actual")
              .map((s) => (
                <Line
                  key={s.key}
                  dataKey={s.key}
                  stroke={s.stroke}
                  strokeWidth={s.strokeWidth}
                  strokeDasharray={s.dash}
                  dot={false}
                  activeDot={{ r: DOT_RADIUS + 1 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              ))}
            {safeDailyLimit !== null ? (
              <ReferenceLine
                y={safeDailyLimit}
                stroke={SAFE_LIMIT_STROKE}
                strokeDasharray={SAFE_LIMIT_DASH}
                strokeWidth={1.5}
              />
            ) : null}
            {depletionDate ? (
              <ReferenceLine
                x={depletionDate}
                stroke={DEPLETION_STROKE}
                strokeDasharray={DEPLETION_DASH}
                label={{
                  value: `Habis ${formatShortDate(depletionDate)}`,
                  position: "insideTopRight",
                  fill: DEPLETION_STROKE,
                  fontSize: 12,
                }}
              />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
