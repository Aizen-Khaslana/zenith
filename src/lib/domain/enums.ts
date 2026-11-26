// Nilai enum domain yang dibagi pakai skema Zod, engine, dan antarmuka.
// Harus sama dengan enum kolom pada src/server/db/schema.ts (Lampiran A).
// Berkas ini tanpa dependensi agar boleh diimpor engine.

export const TRANSACTION_TYPES = ["PEMASUKAN", "PENGELUARAN"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const EXPENSE_TIERS = ["PRIMER", "SEKUNDER", "TERSIER"] as const;
export type ExpenseTier = (typeof EXPENSE_TIERS)[number];

export const FILE_TYPES = ["XLSX", "XLS", "CSV", "MANUAL"] as const;
export type FileType = (typeof FILE_TYPES)[number];

// Status hasil engine (PRD 7.2, 7.3, 7.4), kolom batch_analytics.
export const HEALTH_STATUSES = ["SEHAT", "RAWAN", "KRITIS"] as const;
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
