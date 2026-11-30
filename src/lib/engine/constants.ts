// Single source of truth untuk parameter ambang kesehatan cashflow,
// range saldo sekarat, dan aturan reverse simulation (Master Spec Bagian 2).
// Dipakai bersama oleh Engine (pure functions) dan UI Panel Keterangan.

import type { HealthStatus } from "@/lib/domain/enums";

/** Ambang minimum NCF_ratio untuk status SEHAT (20%). */
export const HEALTHY_NCF_RATIO = 0.2;

/** Ambang minimum NCF_ratio untuk status RAWAN (0%). */
export const RAWAN_NCF_RATIO_MIN = 0;

/**
 * Batas Saldo Sekarat relatif terhadap total dana masuk (S_0 + I_total):
 * S_now <= 10% dari (S_0 + I_total).
 */
export const SEKARAT_BALANCE_RATIO = 0.1;

/**
 * Batas Saldo Rawan relatif terhadap total dana masuk (S_0 + I_total):
 * batas_sekarat < S_now <= 20% dari (S_0 + I_total).
 */
export const RAWAN_BALANCE_RATIO = 0.2;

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
