// Placeholder narasi AI dan template (docs/KEPUTUSAN.md K14). Nilai diformat
// server: Rupiah, persen, dan tanggal Indonesia. Fungsi murni.

import {
  AI_DAILY_UNIT,
  AI_LABEL_MAX_CHARS,
  AI_MAX_LABELS,
} from "@/lib/config/constants";
import { formatLongDate } from "@/lib/format/date";
import {
  EXPENSE_TIER_LABELS,
  REGRESSION_STATUS_LABELS,
  RISK_LEVEL_LABELS,
  TREND_DIRECTION_LABELS,
  healthStatusCodeText,
} from "@/lib/format/labels";
import { formatDecimal, formatPercent } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";

import type {
  AiLabels,
  AiScope,
  AnalisisPayload,
  CommonPayload,
  DashboardPayload,
  PayloadByScope,
  RunwayPayload,
  SavingScenario,
} from "./payload";

export type PlaceholderMap = Record<string, string>;

/** Placeholder ditulis {nama}, huruf kecil, angka, dan garis bawah. */
export const PLACEHOLDER_PATTERN = /\{([a-z0-9_]+)\}/g;

const RUNWAY_DECIMALS = 1;
const ELLIPSIS = "…";

/**
 * Placeholder bernilai Rupiah per hari (K28): akhiran _per_hari, batas aman
 * harian, dan rata-rata pengeluaran per hari. Dirender bersama satuannya.
 */
export function isDailyPlaceholder(name: string): boolean {
  return (
    name.endsWith("_per_hari") ||
    name === "batas_aman_harian" ||
    name === "burn_rate"
  );
}

function daily(value: number): string {
  return `${formatRupiah(value)} ${AI_DAILY_UNIT.akhiran}`;
}

function scenarios(
  map: PlaceholderMap,
  list: readonly SavingScenario[],
  onlyPositive: boolean,
) {
  list.forEach((s, i) => {
    if (onlyPositive && s.hemat_per_hari <= 0) return;
    map[`skenario_${i + 1}_pangkas`] = formatPercent(s.pangkas_persen);
    map[`skenario_${i + 1}_hemat_per_hari`] = daily(s.hemat_per_hari);
  });
}

function count(value: number): string {
  return formatDecimal(value, 0);
}

function setIf(
  map: PlaceholderMap,
  key: string,
  value: string | null | undefined,
) {
  if (value !== null && value !== undefined) map[key] = value;
}

function common(p: CommonPayload): PlaceholderMap {
  const map: PlaceholderMap = {
    periode_hari: count(p.periode_hari),
    jumlah_transaksi: count(p.jumlah_transaksi),
    hari_aktif: count(p.hari_aktif),
    status_kesehatan: healthStatusCodeText(p.status_kesehatan),
  };
  setIf(
    map,
    "ncf_persen",
    p.ncf_persen === null ? null : formatPercent(p.ncf_persen),
  );
  return map;
}

function runwayDays(value: number | null): string | null {
  return value === null ? null : formatDecimal(value, RUNWAY_DECIMALS);
}

function clip(label: string): string {
  return label.length > AI_LABEL_MAX_CHARS
    ? `${label.slice(0, AI_LABEL_MAX_CHARS - 1).trimEnd()}${ELLIPSIS}`
    : label;
}

function posName(rank: number, labels: AiLabels | null): string {
  if (labels === null) return `nama pos peringkat ${rank}`;
  const label = labels.pos[rank - 1]?.trim();
  return label ? clip(label) : `Pos ${rank}`;
}

function frequentName(labels: AiLabels | null): string {
  if (labels === null) return "nama pos paling sering";
  const label = labels.posTersering?.trim();
  return label ? clip(label) : "Pos paling sering";
}

function dashboard(
  p: DashboardPayload,
  labels: AiLabels | null,
): PlaceholderMap {
  const map = common(p);
  map.total_pemasukan = formatRupiah(p.total_pemasukan);
  map.total_pengeluaran = formatRupiah(p.total_pengeluaran);
  map.saldo_sekarang = formatRupiah(p.saldo_sekarang);
  map.status_runway = REGRESSION_STATUS_LABELS[p.status_runway];
  map.tingkat_risiko = RISK_LEVEL_LABELS[p.tingkat_risiko];
  map.sisa_hari = count(p.sisa_hari);
  // Tanpa batas aman (saldo habis) selisih terhadap batas tidak bermakna (K27).
  if (p.batas_aman_harian !== null)
    map.kelebihan_per_hari = daily(p.kelebihan_per_hari);
  setIf(map, "runway_hari", runwayDays(p.runway_hari));
  setIf(
    map,
    "tanggal_habis",
    p.tanggal_habis && formatLongDate(p.tanggal_habis),
  );
  setIf(map, "arah_tren", p.arah_tren && TREND_DIRECTION_LABELS[p.arah_tren]);
  setIf(
    map,
    "tier_terbesar",
    p.tier_terbesar && EXPENSE_TIER_LABELS[p.tier_terbesar],
  );
  setIf(
    map,
    "persen_tier_terbesar",
    p.persen_tier_terbesar === null
      ? null
      : formatPercent(p.persen_tier_terbesar),
  );
  if (p.pos_terbesar) {
    map.pos_1 = posName(1, labels);
    map.pos_1_tier = EXPENSE_TIER_LABELS[p.pos_terbesar.tier];
    map.pos_1_nominal = formatRupiah(p.pos_terbesar.nominal);
    map.pos_1_persen = formatPercent(p.pos_terbesar.persen_dari_total);
  }
  setIf(
    map,
    "batas_aman_harian",
    p.batas_aman_harian === null ? null : daily(p.batas_aman_harian),
  );
  // Hanya skenario dengan penghematan nyata yang ditawarkan untuk saran (K28).
  scenarios(map, p.skenario_hemat, true);
  return map;
}

const TIER_KEYS = [
  ["PRIMER", "primer"],
  ["SEKUNDER", "sekunder"],
  ["TERSIER", "tersier"],
] as const;

function analisis(p: AnalisisPayload, labels: AiLabels | null): PlaceholderMap {
  const map = common(p);
  for (const [tier, key] of TIER_KEYS) {
    const t = p.pengeluaran_per_tier[tier];
    map[`pengeluaran_${key}`] = formatRupiah(t.nominal);
    setIf(
      map,
      `persen_${key}`,
      t.persen === null ? null : formatPercent(t.persen),
    );
  }
  for (const pos of p.pos_teratas.slice(0, AI_MAX_LABELS)) {
    const n = pos.peringkat;
    map[`pos_${n}`] = posName(n, labels);
    map[`pos_${n}_tier`] = EXPENSE_TIER_LABELS[pos.tier];
    map[`pos_${n}_nominal`] = formatRupiah(pos.nominal);
    map[`pos_${n}_persen`] = formatPercent(pos.persen);
  }
  if (p.pemasukan_per_sumber) {
    map.pemasukan_internal = formatRupiah(p.pemasukan_per_sumber.INTERNAL);
    map.pemasukan_eksternal = formatRupiah(p.pemasukan_per_sumber.EKSTERNAL);
  }
  if (p.pos_tersering) {
    map.pos_tersering = frequentName(labels);
    map.pos_tersering_tier = EXPENSE_TIER_LABELS[p.pos_tersering.tier];
    map.pos_tersering_transaksi = count(p.pos_tersering.jumlah_transaksi);
  }
  // K33: rekomendasi ANALISIS hanya bernominal skenario, jadi hanya skenario
  // dengan penghematan nyata yang ditawarkan, sama seperti DASHBOARD (K28).
  scenarios(map, p.skenario_hemat, true);
  return map;
}

function runway(p: RunwayPayload): PlaceholderMap {
  const map = common(p);
  map.saldo_sekarang = formatRupiah(p.saldo_sekarang);
  map.burn_rate = daily(p.burn_rate);
  map.status_runway = REGRESSION_STATUS_LABELS[p.status_runway];
  map.tingkat_risiko = RISK_LEVEL_LABELS[p.tingkat_risiko];
  map.sisa_hari = count(p.sisa_hari);
  // Tanpa batas aman (saldo habis) selisih terhadap batas tidak bermakna (K27).
  if (p.batas_aman_harian !== null)
    map.kelebihan_per_hari = daily(p.kelebihan_per_hari);
  setIf(map, "runway_hari", runwayDays(p.runway_hari));
  setIf(
    map,
    "tanggal_habis",
    p.tanggal_habis && formatLongDate(p.tanggal_habis),
  );
  setIf(map, "arah_tren", p.arah_tren && TREND_DIRECTION_LABELS[p.arah_tren]);
  setIf(
    map,
    "batas_aman_harian",
    p.batas_aman_harian === null ? null : daily(p.batas_aman_harian),
  );
  return map;
}

/**
 * Nilai setiap placeholder yang diizinkan untuk scope ini. Kuncinya menjadi
 * daftar nama placeholder untuk Gemini (nilainya tidak dikirim, K23). `labels`
 * null mengisi {pos_n} dengan deskripsi; labels berisi nama pos asli untuk tampilan.
 */
export function placeholderValues<S extends AiScope>(
  scope: S,
  payload: PayloadByScope[S],
  labels: AiLabels | null,
): PlaceholderMap {
  switch (scope) {
    case "DASHBOARD":
      return dashboard(payload as DashboardPayload, labels);
    case "ANALISIS":
      return analisis(payload as AnalisisPayload, labels);
    default:
      return runway(payload as RunwayPayload);
  }
}

/** Nama placeholder yang dipakai teks, urut kemunculan. */
export function placeholdersIn(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER_PATTERN)].map((m) => m[1]!);
}

/** Mengganti {nama} dengan nilainya. Nama yang tidak dikenal dibiarkan. */
export function renderText(text: string, values: PlaceholderMap): string {
  return text.replace(PLACEHOLDER_PATTERN, (whole, name: string) =>
    Object.hasOwn(values, name) ? values[name]! : whole,
  );
}

/** Mengganti placeholder pada setiap string di dalam struktur keluaran. */
export function renderContent<T>(content: T, values: PlaceholderMap): T {
  if (typeof content === "string") return renderText(content, values) as T;
  if (Array.isArray(content)) {
    return content.map((item: unknown) => renderContent(item, values)) as T;
  }
  if (content !== null && typeof content === "object") {
    return Object.fromEntries(
      Object.entries(content).map(([k, v]) => [k, renderContent(v, values)]),
    ) as T;
  }
  return content;
}
