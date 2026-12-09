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
  AI_MAX_RETRY: 2,
  // K28 (B1.1): 1 panggilan awal + 2 ulang galat sementara + 1 ulang validasi.
  AI_MAX_CALLS_PER_REQUEST: 4,
  AI_MAX_VALIDATION_RETRY: 1,
  // K33: dihitung dari awal permintaan.
  AI_TOTAL_BUDGET_MS: 40_000,
  // K33: sisa anggaran minimum untuk memulai percobaan baru.
  AI_MIN_ATTEMPT_MS: 5_000,
  AI_MAX_LABELS: 5,
  AI_LABEL_MAX_CHARS: 40,
  ENGINE_VERSION: "1.1.0",
  TIMEZONE: "Asia/Jakarta",
} as const;

// Pengecualian: konstanta di luar Lampiran C yang disetujui pemilik produk.
// Tambah di sini hanya dengan kode keputusan pada PRD Bagian 10.3.
const EXCEPTIONS = {
  // K34 (B1.3): AI_TIMEOUT_MS Lampiran C diganti timeout per model.
  AI_TIMEOUT_UTAMA_MS: 12_000,
  AI_TIMEOUT_CADANGAN_MS: 25_000,
  // K-75: panjang maksimal file_name pada PRD 6.1.
  MAX_FILE_NAME_LENGTH: 100,
  // docs/KEPUTUSAN.md K11 sampai K15, K22, dan K24 (Sesi A, mengalahkan PRD).
  AI_MODEL_NAME: "gemini-3.5-flash-lite",
  AI_FALLBACK_MODEL_NAME: "gemini-3.5-flash",
  AI_RETRY_JITTER_MS: 300,
  AI_TEMPERATURE: 0.3,
  AI_MAX_OUTPUT_TOKENS: 1_024,
  AI_THINKING_LEVEL: "minimal",
  AI_RETRY_BACKOFF_MS: 1_000,
  AI_COOLDOWN_MS: { DASHBOARD: 300_000, ANALISIS: 60_000, RUNWAY: 60_000 },
  // K36 (B1.5): jumlah dan panjang keluaran AI dilonggarkan.
  PROMPT_VERSION: "3.5.0",
  AI_SAVING_CUT_PERCENTS: [25, 50],
  AI_TREND_STABLE_PERCENT: 5,
  // K36 (B1.5): jumlah butir 2 sampai 3 dan batas panjang dilonggarkan.
  AI_OUTPUT_LIMITS: {
    DASHBOARD: {
      judul: 80,
      poinMin: 2,
      poinMax: 3,
      poinTeks: 140,
      poinKata: 12,
      saran: 160,
    },
    ANALISIS: {
      ringkasan: 260,
      ringkasanKalimat: 2,
      temuanMin: 2,
      temuanMax: 3,
      temuanJudul: 50,
      temuanDetail: 200,
      rekomendasiMin: 2,
      rekomendasiMax: 3,
      aksi: 160,
      aksiKata: 18,
    },
    RUNWAY: {
      ringkasan: 260,
      ringkasanKalimat: 2,
      langkahMin: 2,
      langkahMax: 3,
      aksi: 160,
      aksiKata: 18,
    },
  },
  RISK_HIGH_RUNWAY_DAYS: 7,
  AI_PLACEHOLDER_RENDER_CHARS: 12,
  // docs/KEPUTUSAN.md K27 (Sesi B1).
  AI_CARD_PLACEHOLDERS: {
    DASHBOARD: [
      "status_kesehatan",
      "ncf_persen",
      "total_pemasukan",
      "total_pengeluaran",
      "saldo_sekarang",
      "runway_hari",
      "tanggal_habis",
      "status_runway",
      "tier_terbesar",
      "persen_tier_terbesar",
      "batas_aman_harian",
      "jumlah_transaksi",
    ],
    ANALISIS: [
      "pengeluaran_primer",
      "pengeluaran_sekunder",
      "pengeluaran_tersier",
      "persen_primer",
      "persen_sekunder",
      "persen_tersier",
      "pos_n",
      "pos_n_tier",
      "pos_n_nominal",
      "pos_n_persen",
      "pemasukan_internal",
      "pemasukan_eksternal",
      "jumlah_transaksi",
    ],
    RUNWAY: [
      "runway_hari",
      "tanggal_habis",
      "burn_rate",
      "tingkat_risiko",
      "status_runway",
      "jumlah_transaksi",
    ],
  },
  AI_FORBIDDEN_PHRASES: {
    sapaan: ["halo", "hai", "selamat"],
    pengisi: ["mari", "berikut", "perlu diketahui"],
    samar: ["kategori utama"],
    istilahTeknis: [
      "skenario pangkas",
      "skenario pemangkasan",
      "skenario hemat",
    ],
    judulGenerik: [
      "ringkasan keuangan",
      "ringkasan arus kas",
      "ringkasan analisis",
      "ringkasan umur saldo",
      "kondisi keuangan anda",
    ],
    sebab: ["karena", "berkat", "akibat", "disebabkan", "sehingga"],
  },
  AI_STATUS_WORDS: ["sehat", "rawan", "kritis"],
  AI_DASHBOARD_SARAN_PLACEHOLDERS: [
    "batas_aman_harian",
    "kelebihan_per_hari",
    "skenario_n_pangkas",
    "skenario_n_hemat_per_hari",
  ],
  AI_ANALISIS_REKOMENDASI_TANPA: [
    "pengeluaran_primer",
    "pengeluaran_sekunder",
    "pengeluaran_tersier",
  ],
  AI_BURN_RATE_GUARD: { placeholder: "burn_rate", frasa: "batas aman" },
  AI_DAILY_UNIT: {
    akhiran: "per hari",
    ikutanTerlarang: [
      "per hari",
      "sehari",
      "tiap hari",
      "setiap hari",
      "/hari",
    ],
  },
  AI_FREQUENT_MIN_COUNT: 2,
  AI_CATEGORY_WORDS: ["primer", "sekunder", "tersier"],
  AI_LIVE_TEST_TARGETS: {
    panggilanPerScope: 30,
    minimalTampilGemini: 29,
    latensiRerataMs: 4_000,
    latensiTerlamaMs: 25_000,
    maksimalUlangAngkaKartu: 3,
    ambang503Persen: 30,
  },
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
