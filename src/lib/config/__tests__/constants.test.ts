import { describe, expect, test } from "bun:test";

import * as constants from "../constants";

// PRD Lampiran C. Setiap konstanta wajib ada dengan nilai persis seperti tabel.
const LAMPIRAN_C = {
  MAX_FILE_BYTES: 5_242_880,
  MAX_ROWS: 5_000,
  MAX_MANUAL_ROWS_UI: 500,
  MAX_ERRORS_SHOWN: 100,
  PREVIEW_ROWS: 5,
  MAX_DAY_SPAN: 366,
  MAX_AMOUNT: 999_999_999,
  MAX_OPENING_BALANCE: 999_999_999,
  MAX_LABEL_LENGTH: 100,
  MIN_EXPENSE_DAYS: 3,
  STALE_DAYS: 14,
  SHORT_PERIOD_DAYS: 28,
  HORIZON_DAYS: 365,
  MIN_REMAINING_DAYS: 7,
  MAX_CUT_PERCENT: 50,
  MAX_TARGET_DAYS: 1_825,
  HEALTHY_RATIO_PERCENT: 20,
  MAX_DIRECTORIES_PER_USER: 10,
  MAX_DIRECTORY_NAME_LENGTH: 100,
  MAX_TARGET_TITLE_LENGTH: 60,
  AI_TIMEOUT_MS: 10_000,
  AI_MAX_RETRY: 2,
  AI_MAX_CALLS_PER_REQUEST: 3,
  AI_MAX_VALIDATION_RETRY: 1,
  AI_TOTAL_BUDGET_MS: 25_000,
  AI_MAX_LABELS: 5,
  AI_LABEL_MAX_CHARS: 40,
  ENGINE_VERSION: "1.1.0",
  TIMEZONE: "Asia/Jakarta",
} as const;

// Pengecualian: konstanta di luar Lampiran C yang disetujui pemilik produk.
// Tambah di sini hanya dengan kode keputusan pada PRD Bagian 10.3.
const EXCEPTIONS = {
  // K-75: panjang maksimal file_name pada PRD 6.1.
  MAX_FILE_NAME_LENGTH: 100,
  // docs/KEPUTUSAN.md K11 sampai K15, K22, dan K24 (Sesi A, mengalahkan PRD).
  AI_MODEL_NAME: "gemini-3.5-flash-lite",
  AI_TEMPERATURE: 0.3,
  AI_MAX_OUTPUT_TOKENS: 1_024,
  AI_THINKING_LEVEL: "minimal",
  AI_RETRY_BACKOFF_MS: 1_000,
  AI_COOLDOWN_MS: { DASHBOARD: 300_000, ANALISIS: 60_000, RUNWAY: 60_000 },
  PROMPT_VERSION: "2.2.0",
  AI_SAVING_CUT_PERCENTS: [25, 50],
  AI_TREND_STABLE_PERCENT: 5,
  AI_OUTPUT_LIMITS: {
    DASHBOARD: { judul: 80, poinMin: 2, poinMax: 3, poinTeks: 110, saran: 120 },
    ANALISIS: {
      ringkasan: 160,
      temuan: 3,
      temuanJudul: 50,
      temuanDetail: 140,
      rekomendasiMin: 2,
      rekomendasiMax: 3,
      aksi: 110,
      aksiKata: 12,
    },
    RUNWAY: {
      ringkasan: 160,
      penjelasanRisiko: 140,
      langkahMin: 2,
      langkahMax: 3,
      aksi: 110,
      aksiKata: 12,
    },
  },
  RISK_HIGH_RUNWAY_DAYS: 7,
  AI_PLACEHOLDER_RENDER_CHARS: 12,
} as const;

describe("konstanta pengecualian (PRD 10.3)", () => {
  test.each(Object.entries(EXCEPTIONS))(
    "%s sesuai keputusan",
    (name, value) => {
      expect(constants).toHaveProperty(name);
      expect(constants[name as keyof typeof constants]).toEqual(value);
    },
  );

  test("pengecualian tidak menimpa nama Lampiran C", () => {
    for (const name of Object.keys(EXCEPTIONS)) {
      expect(Object.keys(LAMPIRAN_C)).not.toContain(name);
    }
  });
});

describe("konstanta Lampiran C", () => {
  test.each(Object.entries(LAMPIRAN_C))(
    "%s sesuai Lampiran C",
    (name, value) => {
      expect(constants).toHaveProperty(name);
      expect(constants[name as keyof typeof constants]).toEqual(value);
    },
  );

  test("tidak ada konstanta di luar Lampiran C dan pengecualian", () => {
    expect(Object.keys(constants).sort()).toEqual(
      [...Object.keys(LAMPIRAN_C), ...Object.keys(EXCEPTIONS)].sort(),
    );
  });

  test.each(["ETA_TENTHS", "ETA_TENTHS_DISPLAYED", "SAVING_PERIOD_DAYS"])(
    "%s sudah dihapus (K-83)",
    (name) => {
      expect(constants).not.toHaveProperty(name);
    },
  );
});
