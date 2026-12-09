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
 * TINGGI: saldo sudah habis, atau runway kurang dari RISK_HIGH_RUNWAY_DAYS.
 * SEDANG: runway kurang dari sisa hari bulan berjalan (H_sisa).
 * RENDAH: selain itu, termasuk runway tidak terhingga.
 */
export function computeRiskLevel({
  runwayStatus,
  runwayDays,
  currentBalance,
  remainingDays,
}: RiskInput): RiskLevel {
  if (runwayStatus === "HABIS" || currentBalance <= 0) return "TINGGI";
  if (runwayStatus === "TIDAK_TERHINGGA" || runwayDays === null) {
    return "RENDAH";
  }
  if (runwayDays < RISK_HIGH_RUNWAY_DAYS) return "TINGGI";
  if (runwayDays < remainingDays) return "SEDANG";
  return "RENDAH";
}
