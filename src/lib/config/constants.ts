// Seluruh konstanta sistem (PRD Lampiran C). Berkas ini satu-satunya sumber
// batas, ambang, dan anggaran waktu (PRD Aturan 3 butir 4).

// Impor file dan dataset
/** Ukuran file maksimal dalam byte, 5 MB (F-02). */
export const MAX_FILE_BYTES = 5_242_880;
/** Jumlah baris data maksimal per dataset (F-05). */
export const MAX_ROWS = 5_000;
/** Jumlah baris maksimal pada tabel input manual di antarmuka (6.1 butir 4). */
export const MAX_MANUAL_ROWS_UI = 500;
/** Jumlah maksimal pesan kesalahan yang dikirim dan ditampilkan (F-06). */
export const MAX_ERRORS_SHOWN = 100;
/** Jumlah baris pratinjau data pada halaman impor. */
export const PREVIEW_ROWS = 5;
/** Rentang data maksimal dalam hari, dihitung sebagai N_hari (F-08, K-66). */
export const MAX_DAY_SPAN = 366;
/** Nominal transaksi maksimal dalam rupiah (V-09). */
export const MAX_AMOUNT = 999_999_999;
/** Saldo Kas Awal maksimal dalam rupiah (V-14, K-40). */
export const MAX_OPENING_BALANCE = 999_999_999;
/** Panjang maksimal Nama Transaksi (V-05). */
export const MAX_LABEL_LENGTH = 100;

/**
 * Panjang maksimal nama berkas pada payload (PRD 6.1). Pengecualian di luar
 * Lampiran C (K-75).
 */
export const MAX_FILE_NAME_LENGTH = 100;

// Engine
/** Hari pengeluaran unik minimal agar regresi dihitung (F-07, K-04). */
export const MIN_EXPENSE_DAYS = 3;
/** W-01 tampil bila D_max lebih dari sekian hari sebelum hari ini. */
export const STALE_DAYS = 14;
/** W-02 tampil bila N_hari kurang dari nilai ini. */
export const SHORT_PERIOD_DAYS = 28;
/** Cakrawala prediksi dan estimasi tanggal habis dalam hari (7.4, K-41). */
export const HORIZON_DAYS = 365;
/** Sisa hari minimal sebelum H_sisa ditambah bulan berikutnya (7.6, K-06). */
export const MIN_REMAINING_DAYS = 7;
/** Pemangkasan tersier maksimal pada simulasi dalam persen, M (7.7, K-80). */
export const MAX_CUT_PERCENT = 50;
/** Target hari maksimal pada simulasi, juga batas perkiraan hari (5.5, K-79). */
export const MAX_TARGET_DAYS = 1_825;
/** Ambang SEHAT dalam persen: 5 × (I - E) ≥ I (7.2). */
export const HEALTHY_RATIO_PERCENT = 20;

// Direktori dan simulasi
/** Jumlah direktori maksimal per pengguna (K-28). */
export const MAX_DIRECTORIES_PER_USER = 10;
/** Panjang maksimal nama direktori (V-16). */
export const MAX_DIRECTORY_NAME_LENGTH = 100;
/** Panjang maksimal judul target simulasi. */
export const MAX_TARGET_TITLE_LENGTH = 60;

// AI (FR-07b)
/** Batas waktu satu panggilan Gemini dalam milidetik. */
export const AI_TIMEOUT_MS = 10_000;
/** Jumlah percobaan ulang panggilan Gemini. */
export const AI_MAX_RETRY = 2;
/** Anggaran waktu total ringkasan AI dalam milidetik. */
export const AI_TOTAL_BUDGET_MS = 25_000;
/**
 * Batas total panggilan Gemini per permintaan, mencakup percobaan ulang karena
 * galat jaringan, kuota, timeout, dan keluaran tidak valid (K13 revisi).
 */
export const AI_MAX_CALLS_PER_REQUEST = AI_MAX_RETRY + 1;
/** Percobaan ulang karena keluaran gagal validasi, di dalam batas di atas. */
export const AI_MAX_VALIDATION_RETRY = 1;
/**
 * Jumlah pos teratas pada payload AI. Sejak Sesi A (K14) nama pos tidak
 * dikirim; pos dikirim sebagai peringkat, tier, nominal, dan persen.
 */
export const AI_MAX_LABELS = 5;
/** Panjang maksimal nama pos saat placeholder {pos_n} ditampilkan. */
export const AI_LABEL_MAX_CHARS = 40;

// AI Sesi A (docs/KEPUTUSAN.md K11 sampai K15)
/**
 * Nama model Gemini kelas Flash (K13, K22). Dipatok eksplisit, bukan alias
 * "latest". Satu-satunya tempat nama model didefinisikan.
 */
export const AI_MODEL_NAME = "gemini-3.5-flash-lite";
/** Suhu sampling Gemini (K13). */
export const AI_TEMPERATURE = 0.3;
/** Batas token keluaran Gemini (K13). */
export const AI_MAX_OUTPUT_TOKENS = 1_024;
/**
 * Tingkat berpikir model seri 3.x (K22). Model 3.x menolak thinkingBudget 0;
 * "minimal" menjaga token keluaran tetap cukup untuk JSON.
 */
export const AI_THINKING_LEVEL = "minimal";
/** Jeda sebelum percobaan ulang galat jaringan atau kuota, dikali nomor percobaan. */
export const AI_RETRY_BACKOFF_MS = 1_000;
/** Jeda coba ulang setelah gagal per scope, dihitung dari updated_at (K12). */
export const AI_COOLDOWN_MS = {
  DASHBOARD: 300_000,
  ANALISIS: 60_000,
  RUNWAY: 60_000,
} as const;
/** Versi prompt. Ikut dalam input_hash sehingga perubahan prompt memicu ulang (K11). */
export const PROMPT_VERSION = "2.2.0";
/** Persentase pangkas Tersier pada skenario_hemat payload ANALISIS. */
export const AI_SAVING_CUT_PERCENTS = [25, 50] as const;
/**
 * arah_tren STABIL bila perubahan tren selama periode (|m| × N_hari) paling
 * banyak persentase ini dari rata-rata pengeluaran harian.
 */
export const AI_TREND_STABLE_PERCENT = 5;
/** Batas karakter keluaran setelah placeholder diganti, dan jumlah butir. */
export const AI_OUTPUT_LIMITS = {
  DASHBOARD: { judul: 80, poinMin: 2, poinMax: 3, poinTeks: 110, saran: 120 },
  ANALISIS: {
    ringkasan: 160,
    temuan: 3,
    temuanJudul: 50,
    temuanDetail: 140,
    rekomendasiMin: 2,
    rekomendasiMax: 3,
    aksi: 110,
    /** Panduan untuk model, bukan batas validasi (K24). */
    aksiKata: 12,
  },
  RUNWAY: {
    ringkasan: 160,
    penjelasanRisiko: 140,
    langkahMin: 2,
    langkahMax: 3,
    aksi: 110,
    /** Panduan untuk model, bukan batas validasi (K25). */
    aksiKata: 12,
  },
} as const;
/** Perkiraan panjang satu placeholder setelah dirender, untuk panduan prompt (K24). */
export const AI_PLACEHOLDER_RENDER_CHARS = 12;
/** Tingkat risiko TINGGI bila runway kurang dari jumlah hari ini (K15). */
export const RISK_HIGH_RUNWAY_DAYS = 7;

// Versi dan waktu
/** Versi engine. Perbedaan dengan nilai tersimpan memicu hitung ulang (7.9). */
export const ENGINE_VERSION = "1.1.0";
/** Zona waktu acuan "hari ini" pada klien dan server (Aturan 3 butir 11). */
export const TIMEZONE = "Asia/Jakarta";
