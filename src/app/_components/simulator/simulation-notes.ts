// Teks pendamping hasil simulasi pada halaman /simulasi (PRD 5.5 butir 7 dan
// 8, AC-04.7). Fungsi murni tanpa React agar dapat dites.

import type { HealthStatus, ScenarioType } from "@/lib/domain/enums";
import { formatRupiah } from "@/lib/format/rupiah";

export const NO_SAVING_TEXT = "Belum ada sisa untuk disisihkan";

export const CAUTION_TEXT =
  "Cashflow belum sehat. Pertimbangkan menunda target ini.";

/** Peringatan cashflow tampil bila status RAWAN atau KRITIS (PRD 5.5 butir 8). */
export function needsCashflowCaution(status: HealthStatus): boolean {
  return status === "CAUTION" || status === "CRITICAL";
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
