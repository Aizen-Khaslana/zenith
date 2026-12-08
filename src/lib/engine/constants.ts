// Parameter indikator Saldo Sekarat dan aturan reverse simulation
// (Master Spec Bagian 2, disesuaikan docs/KEPUTUSAN.md K1).
// Dipakai bersama oleh Engine (pure functions) dan UI Panel Keterangan.

import type { HealthStatus } from "@/lib/domain/enums";

/**
 * Indikator Saldo Sekarat (docs/KEPUTUSAN.md K1): saldo saat ini paling banyak
 * persentase ini dari total dana masuk (S_0 + I_total). Tidak memengaruhi
 * status utama, yang memakai HEALTHY_RATIO_PERCENT di lib/config/constants.ts.
 */
export const SEKARAT_BALANCE_PERCENT = 10;

/** Batas runway maksimal (dalam hari) yang dikategorikan Saldo Sekarat. */
export const SEKARAT_RUNWAY_DAYS = 3;

/** Batas pemangkasan pengeluaran per kategori pada Reverse Simulation (%). */
export const MAX_PRIMER_CUT_PERCENT = 0;
export const MAX_TERSIER_CUT_PERCENT = 100;
export const MAX_SEKUNDER_CUT_PERCENT = 50;

/** Warna semantik baku untuk 3 level status kesehatan. */
export const HEALTH_STATUS_COLORS: Record<HealthStatus, string> = {
  HEALTHY: "#10B981",
  CAUTION: "#F59E0B",
  CRITICAL: "#EF4444",
} as const;
