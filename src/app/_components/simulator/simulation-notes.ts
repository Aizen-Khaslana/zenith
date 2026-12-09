// Teks pendamping hasil simulasi pada halaman /simulasi (PRD 5.5 butir 7 dan
// 8, AC-04.7). Fungsi murni tanpa React agar dapat dites.

import type {
  HealthStatus,
  ScenarioType,
  SimulationVerdict,
} from "@/lib/domain/enums";
import { formatRupiah } from "@/lib/format/rupiah";

export const NO_SAVING_TEXT = "Belum ada sisa untuk disisihkan";

/** Peringatan arus kas tampil bila status RAWAN atau KRITIS (PRD 5.5 butir 8). */
export function needsCashflowCaution(status: HealthStatus): boolean {
  return status === "CAUTION" || status === "CRITICAL";
}

type Feasibility = "REALISTIS" | "TIDAK_REALISTIS";

/** PERLU_HEMAT tetap realistis ("Realistis · Butuh Penyesuaian"). */
function feasibility(verdict: SimulationVerdict): Feasibility {
  return verdict === "TIDAK_REALISTIS" ? "TIDAK_REALISTIS" : "REALISTIS";
}

/**
 * Matriks pesan kelayakan (KD-3): status arus kas × kelayakan target. Satu
 * pesan yang tidak bertentangan dengan Diagnosis Kelayakan. SEHAT tidak
 * memunculkan spanduk; Diagnosis sudah cukup.
 */
export const FEASIBILITY_NOTES: Record<
  "CAUTION" | "CRITICAL",
  Record<Feasibility, string>
> = {
  CAUTION: {
    REALISTIS:
      "Target realistis, tetapi arus kas berstatus Rawan. Simpan sisa dana untuk kebutuhan mendesak lebih dulu.",
    TIDAK_REALISTIS:
      "Target belum terjangkau dan arus kas berstatus Rawan. Pertimbangkan menunda target ini.",
  },
  CRITICAL: {
    REALISTIS:
      "Target realistis, tetapi arus kas berstatus Kritis. Utamakan kebutuhan pokok sebelum menyisihkan untuk target.",
    TIDAK_REALISTIS:
      "Target belum terjangkau dan arus kas berstatus Kritis. Tunda target ini dan utamakan kebutuhan pokok.",
  },
};

/** Pesan spanduk Simulasi, atau null bila tidak perlu spanduk (KD-3). */
export function feasibilityNote(
  status: HealthStatus,
  verdict: SimulationVerdict,
): string | null {
  if (status === "HEALTHY") return null;
  return FEASIBILITY_NOTES[status][feasibility(verdict)];
}

/** Catatan wajib hasil simulasi (AC-04.7). */
export function simulationNotes(scenarioType: ScenarioType): string[] {
  const notes = [
    "Seluruh sisa kas dianggap dialokasikan ke target",
    "Perhitungan mengasumsikan pola pada periode data berlanjut",
  ];
  if (scenarioType === "UTANG") {
    notes.push("Simulasi tidak memperhitungkan bunga");
  }
  return notes;
}

/**
 * Sisihan per hari untuk tampilan. Nilai nol atau negatif tidak ditampilkan
 * sebagai angka (PRD 5.5 butir 7). Nilai positif dibulatkan setengah ke atas
 * (PRD 7.8).
 */
export function formatDailySaving(value: number): string {
  const rounded = Math.round(value);
  if (!(value > 0) || rounded <= 0) return NO_SAVING_TEXT;
  return `${formatRupiah(rounded)} per hari`;
}

/** Posisi slider: nilai di luar rentang ditaruh di ujung, nilai kotak tetap (T6). */
export function sliderPosition(
  value: number,
  min: number,
  max: number,
): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Pesan di bawah kotak nominal bila melebihi batas data server (MAX_AMOUNT).
 * Angka yang diketik tidak dipotong (B2.1 T6).
 */
export function nominalLimitMessage(
  value: number | null,
  max: number,
): string | null {
  if (value === null || value <= max) return null;
  return `Nominal maksimal ${formatRupiah(max)}. Kurangi angkanya agar simulasi dapat dihitung dan disimpan.`;
}
