"use client";

import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
  type TooltipValueType,
} from "recharts";

import { formatLongDate, formatShortDate } from "@/lib/format/date";
import { formatRupiah, formatRupiahCompact } from "@/lib/format/rupiah";
import { cn } from "@/lib/utils";

import { type TrendPoint } from "./trend-series";

type ExpenseTrendChartProps = {
  /** Dari buildTrendSeries. */
  points: TrendPoint[];
  /** Penanda tanggal habis. null bila tidak ada tanggal (PRD 7.4). */
  depletionDate: string | null;
  className?: string;
};

const AXIS_TICK = { fontSize: 11, fill: "var(--color-muted-foreground)" };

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
};

const SERIES: readonly SeriesStyle[] = [
  {
    key: "actual",
    label: "Pengeluaran harian",
    swatch: "text-chart-3",
    stroke: "var(--color-chart-3)",
    strokeWidth: 1.5,
    dot: true,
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
const DEPLETION_DASH = "3 3";
const DOT_RADIUS = 3;

/** Contoh garis legenda: bentuk sama dengan garis pada grafik. */
function LegendSwatch({
  strokeWidth,
  dash,
  dot,
  vertical = false,
}: {
  strokeWidth: number;
  dash?: string;
  dot?: boolean;
  vertical?: boolean;
}) {
  return (
    <svg aria-hidden="true" width="24" height="12" className="shrink-0">
      {vertical ? (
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
    <div className="bg-popover text-popover-foreground border-border rounded-md border px-3 py-2 text-xs shadow-sm">
      <p className="mb-1 font-semibold">{formatLongDate(label)}</p>
      {rows.map((p) => {
        const series = SERIES.find((s) => s.key === p.dataKey);
        return (
          <p key={String(p.dataKey)} className="tabular-nums">
            {series?.label}: {formatRupiah(Math.round(Number(p.value)))}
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
  className,
}: ExpenseTrendChartProps) {
  const visible = SERIES.filter((s) => points.some((p) => p[s.key] !== null));
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
        {visible.map((s) => (
          <li key={s.key} className="flex items-center gap-2">
            <span className={s.swatch}>
              <LegendSwatch
                strokeWidth={s.strokeWidth}
                dash={s.dash}
                dot={s.dot}
              />
            </span>
            {s.label}
          </li>
        ))}
        {depletionDate ? (
          <li className="flex items-center gap-2">
            <span className="text-status-kritis">
              <LegendSwatch strokeWidth={1.5} dash={DEPLETION_DASH} vertical />
            </span>
            Tanggal habis {formatShortDate(depletionDate)}
          </li>
        ) : null}
      </ul>
      <div className="h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={points}
            margin={{ top: 16, right: 8, bottom: 0, left: 0 }}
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
              tickFormatter={formatRupiahCompact}
              tick={AXIS_TICK}
              tickLine={false}
              axisLine={false}
              width={56}
            />
            <Tooltip
              content={ChartTooltip}
              cursor={{ fill: "var(--color-muted)", opacity: 0.35 }}
            />
            {visible.some((s) => s.key === "actual") ? (
              <Bar
                dataKey="actual"
                fill="var(--color-chart-2)"
                radius={[4, 4, 0, 0]}
                maxBarSize={20}
                isAnimationActive={false}
              />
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
            {depletionDate ? (
              <ReferenceLine
                x={depletionDate}
                stroke={DEPLETION_STROKE}
                strokeDasharray={DEPLETION_DASH}
                label={{
                  value: `Habis ${formatShortDate(depletionDate)}`,
                  position: "insideTopRight",
                  fill: DEPLETION_STROKE,
                  fontSize: 11,
                }}
              />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
