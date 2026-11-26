// Penyusun deret grafik tren pengeluaran harian (PRD 5.4, 7.4). Fungsi murni.
// Garis regresi hanya untuk DIPREDIKSI dan TIDAK_HABIS. Proyeksi
// max(0, m × t + c) disambung dari hari terakhir sampai tanggal habis, hanya
// untuk DIPREDIKSI. ESTIMASI_RATA_RATA memperpanjang sumbu sampai tanggal
// estimasi tanpa garis.

import { addDays, diffDays } from "@/lib/date/calendar";
import type { RegressionStatus } from "@/lib/domain/enums";

export type TrendPoint = {
  date: string;
  actual: number | null;
  trend: number | null;
  projection: number | null;
};

export type TrendSeriesInput = {
  dailyExpenses: readonly { date: string; amount: number }[];
  regressionStatus: RegressionStatus;
  slopeM: number | null;
  interceptC: number | null;
  depletionDate: string | null;
};

const WITH_TREND: readonly RegressionStatus[] = ["DIPREDIKSI", "TIDAK_HABIS"];
const WITH_EXTENDED_AXIS: readonly RegressionStatus[] = [
  "DIPREDIKSI",
  "ESTIMASI_RATA_RATA",
];

export function buildTrendSeries({
  dailyExpenses,
  regressionStatus,
  slopeM,
  interceptC,
  depletionDate,
}: TrendSeriesInput): TrendPoint[] {
  const first = dailyExpenses[0];
  if (!first) return [];
  const dayCount = dailyExpenses.length;

  const coefficients =
    WITH_TREND.includes(regressionStatus) &&
    slopeM !== null &&
    interceptC !== null
      ? { m: slopeM, c: interceptC }
      : null;
  const hasLine = coefficients !== null;
  const line = (t: number) =>
    coefficients ? Math.max(0, coefficients.m * t + coefficients.c) : null;

  const extraDays =
    depletionDate && WITH_EXTENDED_AXIS.includes(regressionStatus)
      ? Math.max(0, diffDays(depletionDate, dailyExpenses[dayCount - 1]!.date))
      : 0;
  const projects = hasLine && regressionStatus === "DIPREDIKSI";

  const points: TrendPoint[] = [];
  for (let i = 0; i < dayCount + extraDays; i++) {
    const t = i + 1;
    const inPeriod = i < dayCount;
    points.push({
      date: addDays(first.date, i),
      actual: inPeriod ? dailyExpenses[i]!.amount : null,
      trend: inPeriod ? line(t) : null,
      projection: projects && t >= dayCount ? line(t) : null,
    });
  }
  return points;
}
