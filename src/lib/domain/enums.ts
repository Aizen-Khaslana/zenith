// Nilai enum domain yang dibagi pakai skema Zod, engine, dan antarmuka.
// Harus sama dengan enum kolom pada src/server/db/schema.ts (Lampiran A).
// Berkas ini tanpa dependensi agar boleh diimpor engine.

export const TRANSACTION_TYPES = ["PEMASUKAN", "PENGELUARAN"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const EXPENSE_TIERS = ["PRIMER", "SEKUNDER", "TERSIER"] as const;
export type ExpenseTier = (typeof EXPENSE_TIERS)[number];

export const INCOME_SOURCES = ["INTERNAL", "EKSTERNAL"] as const;
export type IncomeSource = (typeof INCOME_SOURCES)[number];

export const FILE_TYPES = ["XLSX", "XLS", "CSV", "MANUAL"] as const;
export type FileType = (typeof FILE_TYPES)[number];

export const CARD_THEMES = [
  "daily",
  "school",
  "family",
  "job",
  "hobby",
  "travel",
  "savings",
  "event",
] as const;
export type CardTheme = (typeof CARD_THEMES)[number];

// Status hasil engine (PRD 7.2, 7.3, 7.4), kolom batch_analytics.
export const HEALTH_STATUSES = ["HEALTHY", "CAUTION", "CRITICAL"] as const;
export type HealthStatus = (typeof HEALTH_STATUSES)[number];

export const RUNWAY_STATUSES = ["NORMAL", "TIDAK_TERHINGGA", "HABIS"] as const;
export type RunwayStatus = (typeof RUNWAY_STATUSES)[number];

export const REGRESSION_STATUSES = [
  "DATA_TIDAK_CUKUP",
  "SUDAH_HABIS",
  "ESTIMASI_RATA_RATA",
  "DIPREDIKSI",
  "TIDAK_HABIS",
] as const;
export type RegressionStatus = (typeof REGRESSION_STATUSES)[number];

// Simulasi (PRD 6.6, 7.7). SCENARIO_TYPES sama dengan simulations.scenario_type.
export const SCENARIO_TYPES = ["BARANG_IMPIAN", "UTANG"] as const;
export type ScenarioType = (typeof SCENARIO_TYPES)[number];

/** Hasil penilaian simulator, tidak disimpan (7.9). */
export const SIMULATION_VERDICTS = [
  "REALISTIS",
  "PERLU_HEMAT",
  "TIDAK_REALISTIS",
] as const;
export type SimulationVerdict = (typeof SIMULATION_VERDICTS)[number];
