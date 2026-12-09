// Tingkat risiko saldo habis (docs/KEPUTUSAN.md K15). Fungsi murni.

import { RISK_HIGH_RUNWAY_DAYS } from "@/lib/config/constants";
import type { RunwayStatus } from "@/lib/domain/enums";

export type RiskLevel = "TINGGI" | "SEDANG" | "RENDAH";

export type RiskInput = {
  runwayStatus: RunwayStatus;
  /** R mentah (tanpa pembulatan). 0 bila HABIS, null bila TIDAK_TERHINGGA. */
  runwayDays: number | null;
  currentBalance: number;
  /** H_sisa dari computeRemainingDays, sama dengan sisa_hari pada payload AI. */
  remainingDays: number;
};

/**
 * Kode alasan tingkat risiko (K28), dipakai server untuk menulis penjelasan
 * risiko. null berarti tidak ada alasan risiko (RENDAH).
 */
export type RiskReason =
  "SALDO_HABIS" | "RUNWAY_SANGAT_PENDEK" | "RUNWAY_KURANG_DARI_SISA_HARI";

const REASON_LEVEL: Record<RiskReason, RiskLevel> = {
  SALDO_HABIS: "TINGGI",
  RUNWAY_SANGAT_PENDEK: "TINGGI",
  RUNWAY_KURANG_DARI_SISA_HARI: "SEDANG",
};

/**
 * SALDO_HABIS: saldo sudah habis. RUNWAY_SANGAT_PENDEK: runway kurang dari
 * RISK_HIGH_RUNWAY_DAYS. RUNWAY_KURANG_DARI_SISA_HARI: runway kurang dari sisa
 * hari bulan berjalan (H_sisa). null: selain itu, termasuk runway tidak terhingga.
 */
export function computeRiskReason({
  runwayStatus,
  runwayDays,
  currentBalance,
  remainingDays,
}: RiskInput): RiskReason | null {
  if (runwayStatus === "HABIS" || currentBalance <= 0) return "SALDO_HABIS";
  if (runwayStatus === "TIDAK_TERHINGGA" || runwayDays === null) return null;
  if (runwayDays < RISK_HIGH_RUNWAY_DAYS) return "RUNWAY_SANGAT_PENDEK";
  if (runwayDays < remainingDays) return "RUNWAY_KURANG_DARI_SISA_HARI";
  return null;
}

/**
 * TINGGI: saldo sudah habis, atau runway kurang dari RISK_HIGH_RUNWAY_DAYS.
 * SEDANG: runway kurang dari sisa hari bulan berjalan (H_sisa).
 * RENDAH: selain itu, termasuk runway tidak terhingga.
 */
export function computeRiskLevel(input: RiskInput): RiskLevel {
  const reason = computeRiskReason(input);
  return reason === null ? "RENDAH" : REASON_LEVEL[reason];
}
