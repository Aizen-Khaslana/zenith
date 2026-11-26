// Pembulatan untuk lapisan tampilan (PRD 7.8). Engine menyimpan nilai mentah.
// Pembulatan dihitung dari pecahan bilangan bulat dengan BigInt, sehingga hasil
// kasus seri (misalnya 1,15 ke satu desimal) pasti, tidak bergantung galat float.

import type { BatchAnalytics, BatchDerived } from "./types";

// Presisi tampilan menurut tabel Bagian 7.8.
const RUPIAH_DECIMALS = 0;
const RUNWAY_DECIMALS = 1;
const PERCENT_DECIMALS = 1;
const PERCENT = 100;
const DECIMAL_BASE = 10n;

function ratioHalfUp(
  numerator: bigint,
  denominator: bigint,
  decimals: number,
): number {
  const scale = DECIMAL_BASE ** BigInt(decimals);
  // floor((n × skala) / d + 1/2) = floor((2 × n × skala + d) / (2 × d))
  const scaled = (2n * numerator * scale + denominator) / (2n * denominator);
  return decimals === 0 ? Number(scaled) : Number(scaled) / Number(scale);
}

function assertSafeInteger(value: number, name: string) {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} harus bilangan bulat: ${value}`);
  }
}

/**
 * numerator / denominator dibulatkan setengah ke atas pada `decimals` desimal.
 * Hanya untuk pecahan tidak negatif (B dan R tidak pernah negatif).
 */
export function roundHalfUpRatio(
  numerator: number,
  denominator: number,
  decimals: number,
): number {
  assertSafeInteger(numerator, "Pembilang");
  assertSafeInteger(denominator, "Penyebut");
  assertSafeInteger(decimals, "Jumlah desimal");
  if (numerator < 0) throw new RangeError("Pembilang tidak boleh negatif");
  if (denominator <= 0) throw new RangeError("Penyebut harus lebih dari 0");
  if (decimals < 0) throw new RangeError("Jumlah desimal tidak boleh negatif");
  return ratioHalfUp(BigInt(numerator), BigInt(denominator), decimals);
}

/** B = E / N_hari, rupiah bulat, setengah ke atas. */
export function roundBurnRate({
  totalExpense,
  dayCount,
}: Pick<BatchAnalytics, "totalExpense"> & Pick<BatchDerived, "dayCount">) {
  return roundHalfUpRatio(totalExpense, dayCount, RUPIAH_DECIMALS);
}

/**
 * R = S_now / B = S_now × N_hari / E, satu desimal, setengah ke atas.
 * 0 bila HABIS, null bila TIDAK_TERHINGGA (PRD 7.3).
 */
export function roundRunwayDays({
  runwayStatus,
  currentBalance,
  totalExpense,
  dayCount,
}: Pick<BatchAnalytics, "runwayStatus" | "currentBalance" | "totalExpense"> &
  Pick<BatchDerived, "dayCount">): number | null {
  if (runwayStatus === "HABIS") return 0;
  if (runwayStatus === "TIDAK_TERHINGGA") return null;
  assertSafeInteger(currentBalance, "S_now");
  assertSafeInteger(totalExpense, "E");
  assertSafeInteger(dayCount, "N_hari");
  if (currentBalance <= 0 || totalExpense <= 0 || dayCount <= 0) {
    throw new RangeError("Runway NORMAL butuh S_now, E, dan N_hari positif");
  }
  return ratioHalfUp(
    BigInt(currentBalance) * BigInt(dayCount),
    BigInt(totalExpense),
    RUNWAY_DECIMALS,
  );
}

/**
 * numerator / denominator dipotong ke arah nol pada `decimals` desimal.
 * Pembilang boleh negatif (NCF_ratio, PRD 7.8). Hasil nol tidak bertanda.
 */
export function truncateRatio(
  numerator: number,
  denominator: number,
  decimals: number,
): number {
  assertSafeInteger(numerator, "Pembilang");
  assertSafeInteger(denominator, "Penyebut");
  assertSafeInteger(decimals, "Jumlah desimal");
  if (denominator <= 0) throw new RangeError("Penyebut harus lebih dari 0");
  if (decimals < 0) throw new RangeError("Jumlah desimal tidak boleh negatif");
  const scale = DECIMAL_BASE ** BigInt(decimals);
  // Pembagian BigInt sudah memotong ke arah nol.
  const scaled = (BigInt(numerator) * scale) / BigInt(denominator);
  const result = Number(scaled) / Number(scale);
  return result === 0 ? 0 : result;
}

/**
 * NCF_ratio dalam persen, satu desimal, dipotong ke arah nol (PRD 7.8).
 * null bila I_total = 0 (rasio tidak tersedia, PRD 7.2).
 */
export function roundNcfPercent({
  totalIncome,
  totalExpense,
}: Pick<BatchAnalytics, "totalIncome" | "totalExpense">): number | null {
  if (totalIncome === 0) return null;
  return truncateRatio(
    (totalIncome - totalExpense) * PERCENT,
    totalIncome,
    PERCENT_DECIMALS,
  );
}

/**
 * ρ = E_jenis / E dalam persen, satu desimal, setengah ke atas (PRD 7.8).
 * null bila E = 0.
 */
export function roundAllocationPercent(
  tierExpense: number,
  totalExpense: number,
): number | null {
  if (totalExpense === 0) return null;
  return roundHalfUpRatio(
    tierExpense * PERCENT,
    totalExpense,
    PERCENT_DECIMALS,
  );
}

export type RunwayGapDirection =
  "REGRESSION_EARLIER" | "REGRESSION_LATER" | "SAME";

/**
 * Selisih pembanding R - n untuk status DIPREDIKSI (PRD 7.4). Dibulatkan
 * setengah ke atas dari nilai mutlaknya, satu desimal; arahnya dinyatakan
 * terpisah (K-85). R = S_now × N_hari / E.
 */
export function roundRunwayGap(
  {
    currentBalance,
    totalExpense,
    dayCount,
  }: Pick<BatchAnalytics, "currentBalance" | "totalExpense"> &
    Pick<BatchDerived, "dayCount">,
  depletionDays: number,
): { days: number; direction: RunwayGapDirection } {
  assertSafeInteger(currentBalance, "S_now");
  assertSafeInteger(totalExpense, "E");
  assertSafeInteger(dayCount, "N_hari");
  assertSafeInteger(depletionDays, "n");
  if (currentBalance <= 0 || totalExpense <= 0 || dayCount <= 0) {
    throw new RangeError("Selisih butuh S_now, E, dan N_hari positif");
  }
  // (R - n) × E = S_now × N_hari - n × E
  const numerator =
    BigInt(currentBalance) * BigInt(dayCount) -
    BigInt(depletionDays) * BigInt(totalExpense);
  const absolute = numerator < 0n ? -numerator : numerator;
  return {
    days: ratioHalfUp(absolute, BigInt(totalExpense), RUNWAY_DECIMALS),
    direction:
      numerator > 0n
        ? "REGRESSION_EARLIER"
        : numerator < 0n
          ? "REGRESSION_LATER"
          : "SAME",
  };
}

/**
 * Pecahan tidak negatif dibulatkan setengah ke atas (PRD 7.8: sisihan per
 * hari dan nilai pemangkasan per hari). Pecahan negatif ditolak; pemanggil
 * menampilkan "Belum ada sisa untuk disisihkan" untuk g ≤ 0.
 */
export function roundFractionHalfUp(
  { numerator, denominator }: { numerator: number; denominator: number },
  decimals: number,
): number {
  return roundHalfUpRatio(numerator, denominator, decimals);
}
