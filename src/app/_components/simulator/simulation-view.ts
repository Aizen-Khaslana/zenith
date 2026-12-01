// Teks card penilaian dan card rekomendasi simulasi (PRD 5.5 butir 3 sampai
// 8). Fungsi murni di atas SimulationResult; pembulatan mengikuti PRD 7.8.

import { MAX_CUT_PERCENT, MAX_TARGET_DAYS } from "@/lib/config/constants";
import type {
  HealthStatus,
  ScenarioType,
  SimulationVerdict,
} from "@/lib/domain/enums";
import { roundFractionHalfUp } from "@/lib/engine/rounding";
import type {
  Fraction,
  SimulationPattern,
  SimulationResult,
} from "@/lib/engine/types";
import { formatDecimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";

const NOT_AVAILABLE = "Tidak tersedia dengan pola saat ini";
const NO_SAVING = "Belum ada sisa untuk disisihkan";
const WITH_MAX_CUT = `dengan hemat ${MAX_CUT_PERCENT}%`;

export const CAUTION_TEXT =
  "Cashflow belum sehat. Pertimbangkan menunda target ini.";

const VERDICT_VIEW: Record<
  SimulationVerdict,
  { label: string; tone: HealthStatus }
> = {
  REALISTIS: { label: "Realistis", tone: "HEALTHY" },
  PERLU_HEMAT: { label: "Bisa dengan penghematan", tone: "CAUTION" },
  TIDAK_REALISTIS: { label: "Tidak realistis", tone: "CRITICAL" },
};

/** g ≤ 0 ditulis tanpa angka negatif (butir 7). */
function savingText(saving: Fraction): string {
  return saving.numerator > 0
    ? `${formatRupiah(roundFractionHalfUp(saving, 0))} per hari`
    : NO_SAVING;
}

/** Perkiraan hari (butir 6). */
function daysText(days: number | null): string {
  if (days === null) return NOT_AVAILABLE;
  if (days > MAX_TARGET_DAYS) {
    return `lebih dari ${formatDecimal(MAX_TARGET_DAYS, 0)} hari`;
  }
  return `${days} hari`;
}

export type Assessment = {
  label: string;
  tone: HealthStatus;
  lines: string[];
};

export function buildAssessment(result: SimulationResult): Assessment {
  const view = VERDICT_VIEW[result.verdict];
  const { current, maxCut } = result;
  if (result.need === 0 || !current || !maxCut) {
    return {
      ...view,
      lines: [
        "Target sudah terjangkau dari sisa kas saat ini",
        `Sisa kas setelah membeli: ${formatRupiah(result.remainingAfterPurchase ?? 0)}`,
      ],
    };
  }
  const need = `Kebutuhan per hari: ${formatRupiah(result.dailyNeed ?? 0)}`;
  const currentSaving = `Sisihan saat ini: ${savingText(current.dailySaving)}`;
  if (result.verdict === "REALISTIS") {
    return {
      ...view,
      lines: [
        need,
        currentSaving,
        `Dengan pola saat ini, target tercapai dalam ${daysText(current.estimatedDays)}`,
      ],
    };
  }
  const estimate =
    current.estimatedDays === null && maxCut.estimatedDays === null
      ? `Perkiraan: ${NOT_AVAILABLE}`
      : `Perkiraan: ${daysText(current.estimatedDays)} dengan pola saat ini, ${daysText(maxCut.estimatedDays)} ${WITH_MAX_CUT}`;
  return {
    ...view,
    lines: [
      need,
      currentSaving,
      `Sisihan ${WITH_MAX_CUT}: ${savingText(maxCut.dailySaving)}`,
      ...(result.cut ? [`Pemangkasan tersier: ${result.cut.percent}%`] : []),
      estimate,
    ],
  };
}

export type StrategyId = "HEMAT" | "PERPANJANG" | "TURUNKAN" | "TAMBAH";

export type Strategy = {
  id: StrategyId;
  title: string;
  /** Nilai pola saat ini dapat dihitung. */
  available: boolean;
  main: string;
  /** Baris "dengan hemat 50%". null bila tidak ada atau tanpa tersier. */
  second: string | null;
};

type PatternText = (pattern: SimulationPattern) => string | null;

const extendText: PatternText = (p) =>
  p.estimatedDays === null ? null : daysText(p.estimatedDays);
const lowerText: PatternText = (p) =>
  p.reducedTarget === null ? null : formatRupiah(p.reducedTarget);
const incomeText: PatternText = (p) =>
  p.extraIncomePerDay === 0
    ? "Tidak perlu tambahan pemasukan"
    : `${formatRupiah(p.extraIncomePerDay)} per hari`;

export function buildStrategies(
  result: SimulationResult,
  expenseTersier: number,
): Strategy[] {
  const { current, maxCut } = result;
  if (!current || !maxCut) return [];
  const showSecond = expenseTersier > 0;

  const fromPattern = (
    id: StrategyId,
    title: string,
    text: PatternText,
  ): Strategy => {
    const main = text(current);
    const second = text(maxCut);
    return {
      id,
      title,
      available: main !== null,
      main: main ?? NOT_AVAILABLE,
      second: showSecond ? `${second ?? NOT_AVAILABLE} ${WITH_MAX_CUT}` : null,
    };
  };

  const hemat: Strategy = {
    id: "HEMAT",
    title: "Hemat",
    available: true,
    main: result.cut
      ? `Pangkas pengeluaran tersier ${result.cut.percent}% (sekitar ${formatRupiah(roundFractionHalfUp(result.cut.perDay, 0))} per hari)`
      : `Pemangkasan tersier ${MAX_CUT_PERCENT}% belum cukup`,
    second: null,
  };

  return [
    hemat,
    fromPattern("PERPANJANG", "Perpanjang waktu", extendText),
    fromPattern("TURUNKAN", "Turunkan target", lowerText),
    fromPattern("TAMBAH", "Tambah pemasukan", incomeText),
  ];
}

const RED_ORDER: readonly StrategyId[] = ["PERPANJANG", "TURUNKAN", "TAMBAH"];

/** Pilihan bawaan (butir 5). Tidak disimpan. */
export function defaultStrategy(
  verdict: SimulationVerdict,
  strategies: Strategy[],
): StrategyId {
  if (verdict === "PERLU_HEMAT") return "HEMAT";
  return (
    RED_ORDER.find((id) => strategies.find((s) => s.id === id)?.available) ??
    "TAMBAH"
  );
}

/** Catatan hasil (AC-04.7). */
export function simulationNotes(scenarioType: ScenarioType): string[] {
  const notes = [
    "Seluruh sisa kas dianggap dialokasikan ke target",
    "Perhitungan mengasumsikan pola pada periode data berlanjut",
  ];
  if (scenarioType === "UTANG")
    notes.push("Simulasi tidak memperhitungkan bunga");
  return notes;
}
