// Label tampilan untuk nilai enum domain (docs/KEPUTUSAN.md K19). Nilai enum di
// database tetap berbahasa Inggris (K4); semua teks antarmuka, narasi, dan PDF
// mengambil label dari berkas ini.
import type {
  ExpenseTier,
  HealthStatus,
  IncomeSource,
  RegressionStatus,
  ScenarioType,
  SimulationVerdict,
  TransactionType,
} from "@/lib/domain/enums";

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  PEMASUKAN: "Pemasukan",
  PENGELUARAN: "Pengeluaran",
};

export const EXPENSE_TIER_LABELS: Record<ExpenseTier, string> = {
  PRIMER: "Primer",
  SEKUNDER: "Sekunder",
  TERSIER: "Tersier",
};

/** Kode status kesehatan berbahasa Indonesia, dipakai payload AI. */
export type HealthStatusCode = "SEHAT" | "RAWAN" | "KRITIS";

export const HEALTH_STATUS_CODES: Record<HealthStatus, HealthStatusCode> = {
  HEALTHY: "SEHAT",
  CAUTION: "RAWAN",
  CRITICAL: "KRITIS",
};

/** Label lencana dan filter status (K19): SEHAT, RAWAN, KRITIS. */
export function healthStatusBadgeLabel(status: HealthStatus): string {
  return HEALTH_STATUS_CODES[status];
}

/** Label status dalam kalimat: Sehat, Rawan, Kritis. */
export function healthStatusText(status: HealthStatus): string {
  return HEALTH_STATUS_TEXTS[HEALTH_STATUS_CODES[status]];
}

const HEALTH_STATUS_TEXTS: Record<HealthStatusCode, string> = {
  SEHAT: "Sehat",
  RAWAN: "Rawan",
  KRITIS: "Kritis",
};

export function healthStatusCodeText(code: HealthStatusCode): string {
  return HEALTH_STATUS_TEXTS[code];
}

export const REGRESSION_STATUS_LABELS: Record<RegressionStatus, string> = {
  DIPREDIKSI: "Prediksi tren",
  ESTIMASI_RATA_RATA: "Estimasi rata-rata",
  TIDAK_HABIS: "Tidak diprediksi habis",
  SUDAH_HABIS: "Saldo sudah habis",
  DATA_TIDAK_CUKUP: "Data belum cukup",
};

export const INCOME_SOURCE_LABELS: Record<IncomeSource, string> = {
  INTERNAL: "Internal",
  EKSTERNAL: "Eksternal",
};

export const SIMULATION_VERDICT_LABELS: Record<SimulationVerdict, string> = {
  REALISTIS: "Realistis",
  PERLU_HEMAT: "Perlu hemat",
  TIDAK_REALISTIS: "Tidak realistis",
};

export const SCENARIO_TYPE_LABELS: Record<ScenarioType, string> = {
  BARANG_IMPIAN: "Barang impian",
  UTANG: "Pelunasan utang",
};

export type RiskLevelCode = "TINGGI" | "SEDANG" | "RENDAH";

export const RISK_LEVEL_LABELS: Record<RiskLevelCode, string> = {
  TINGGI: "Tinggi",
  SEDANG: "Sedang",
  RENDAH: "Rendah",
};

export type TrendDirection = "NAIK" | "TURUN" | "STABIL";

export const TREND_DIRECTION_LABELS: Record<TrendDirection, string> = {
  NAIK: "naik",
  TURUN: "turun",
  STABIL: "stabil",
};
