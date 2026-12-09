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
/**
 * Batas waktu satu panggilan model utama (`AI_MODEL_NAME`) dalam milidetik
 * (K34): sekitar dua kali p95 panggilan selesai model utama pada uji B1.2
 * (3,8 sampai 5,9 detik), agar panggilan yang menggantung tidak menghabiskan
 * anggaran. Panggilan memakai min(nilai ini, sisa anggaran).
 */
export const AI_TIMEOUT_UTAMA_MS = 12_000;
/**
 * Batas waktu satu panggilan model cadangan (`AI_FALLBACK_MODEL_NAME`) dalam
 * milidetik (K34): p95 panggilan selesai model cadangan pada uji B1.2 sampai
 * 25,7 detik. Panggilan memakai min(nilai ini, sisa anggaran).
 */
export const AI_TIMEOUT_CADANGAN_MS = 25_000;
/**
 * Percobaan ulang untuk galat sementara (HTTP 503, 429, 5xx lain, galat
 * jaringan, timeout). Penghitungnya terpisah dari percobaan ulang validasi (K28).
 */
export const AI_MAX_RETRY = 2;
/**
 * Anggaran waktu total satu permintaan narasi dalam milidetik (K33), dihitung
 * dari awal prosedur tRPC: termasuk baca database, semua panggilan, jeda
 * mundur, dan jitter.
 */
export const AI_TOTAL_BUDGET_MS = 40_000;
/**
 * Percobaan baru tidak dimulai bila sisa anggaran total kurang dari ini (K33);
 * permintaan langsung jatuh ke template.
 */
export const AI_MIN_ATTEMPT_MS = 5_000;
/** Percobaan ulang karena keluaran gagal validasi (K13 revisi, K28). */
export const AI_MAX_VALIDATION_RETRY = 1;
/**
 * Batas total panggilan Gemini per permintaan: satu panggilan awal, percobaan
 * ulang galat sementara, dan percobaan ulang validasi (K28). Anggaran waktu
 * AI_TOTAL_BUDGET_MS tetap berlaku di atas batas ini.
 */
export const AI_MAX_CALLS_PER_REQUEST =
  1 + AI_MAX_RETRY + AI_MAX_VALIDATION_RETRY;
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
/**
 * Model cadangan (K28). Dipakai untuk percobaan berikutnya setelah HTTP 503
 * pertama pada satu permintaan, dengan konfigurasi yang sama. Tidak masuk
 * input_hash.
 */
export const AI_FALLBACK_MODEL_NAME = "gemini-3.5-flash";
/** Suhu sampling Gemini (K13). */
export const AI_TEMPERATURE = 0.3;
/**
 * Batas token keluaran Gemini (K13). Dicek ulang K36: kasus terburuk
 * ANALISIS sekitar 648 token, dengan margin 50 persen sekitar 972 token.
 */
export const AI_MAX_OUTPUT_TOKENS = 1_024;
/**
 * Tingkat berpikir model seri 3.x (K22). Model 3.x menolak thinkingBudget 0;
 * "minimal" menjaga token keluaran tetap cukup untuk JSON.
 */
export const AI_THINKING_LEVEL = "minimal";
/**
 * Jeda awal sebelum percobaan ulang galat sementara. Jeda ke-n adalah
 * AI_RETRY_BACKOFF_MS × 2^(n-1) ditambah jitter acak (K28).
 */
export const AI_RETRY_BACKOFF_MS = 1_000;
/** Jitter acak maksimal yang ditambahkan ke jeda percobaan ulang (K28). */
export const AI_RETRY_JITTER_MS = 300;
/** Jeda coba ulang setelah gagal per scope, dihitung dari updated_at (K12). */
export const AI_COOLDOWN_MS = {
  DASHBOARD: 300_000,
  ANALISIS: 60_000,
  RUNWAY: 60_000,
} as const;
/** Versi prompt. Ikut dalam input_hash sehingga perubahan prompt memicu ulang (K11). */
export const PROMPT_VERSION = "3.5.0";
/** Persentase pangkas Tersier pada skenario_hemat payload ANALISIS. */
export const AI_SAVING_CUT_PERCENTS = [25, 50] as const;
/**
 * arah_tren STABIL bila perubahan tren selama periode (|m| × N_hari) paling
 * banyak persentase ini dari rata-rata pengeluaran harian.
 */
export const AI_TREND_STABLE_PERCENT = 5;
/**
 * Batas karakter keluaran setelah placeholder diganti, dan jumlah butir.
 * Jumlah butir dibatasi sejak B1 (K27) dan dilonggarkan K36: DASHBOARD 2
 * sampai 3 poin, ANALISIS ringkasan 1 sampai 2 kalimat dengan 2 sampai 3
 * temuan dan rekomendasi, RUNWAY 2 sampai 3 langkah.
 */
export const AI_OUTPUT_LIMITS = {
  DASHBOARD: {
    judul: 80,
    poinMin: 2,
    poinMax: 3,
    poinTeks: 140,
    /** Panduan untuk model, bukan batas validasi (K27). */
    poinKata: 12,
    saran: 160,
  },
  ANALISIS: {
    ringkasan: 260,
    /** Ringkasan 1 sampai sekian kalimat (K36), divalidasi. */
    ringkasanKalimat: 2,
    temuanMin: 2,
    temuanMax: 3,
    temuanJudul: 50,
    temuanDetail: 200,
    rekomendasiMin: 2,
    rekomendasiMax: 3,
    aksi: 160,
    /** Panduan untuk model, bukan batas validasi (K24, K36). */
    aksiKata: 18,
  },
  RUNWAY: {
    ringkasan: 260,
    /** Panduan jumlah kalimat ringkasan untuk model, bukan batas validasi (K36). */
    ringkasanKalimat: 2,
    langkahMin: 2,
    langkahMax: 3,
    aksi: 160,
    /** Panduan untuk model, bukan batas validasi (K25, K36). */
    aksiKata: 18,
  },
} as const;
/** Perkiraan panjang satu placeholder setelah dirender, untuk panduan prompt (K24). */
export const AI_PLACEHOLDER_RENDER_CHARS = 12;
/**
 * Placeholder yang nilainya sudah tampil sebagai kartu di tab tempat narasi
 * muncul (K27). Sejak B1.1 (K28) placeholder ini tidak ditawarkan untuk judul,
 * ringkasan, poin, dan temuan, sehingga ditolak validasi sebagai placeholder
 * tidak dikenal di bidang itu. Saran dan langkah boleh memakainya. Daftar pos_n
 * berlaku untuk n sampai AI_MAX_LABELS.
 */
export const AI_CARD_PLACEHOLDERS = {
  // Tab Ringkasan: kartu EKG, tiga StatCard, kartu Daya Tahan, donut
  // Alokasi, chip Rekapitulasi, dan bilah direktori (jumlah transaksi).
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
  // Tab Analisis: donut dan bar kategori, kartu Komposisi Pemasukan, daftar
  // lima pos terbesar, dan bilah direktori.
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
  // Tab Runway: chip risiko, dua StatCard, garis waktu, dan bilah direktori.
  RUNWAY: [
    "runway_hari",
    "tanggal_habis",
    "burn_rate",
    "tingkat_risiko",
    "status_runway",
    "jumlah_transaksi",
  ],
} as const;
/**
 * Frasa terlarang pada keluaran AI (K27), dicocokkan tanpa membedakan huruf
 * besar. Sapaan dan pengisi hanya di awal kalimat; frasa samar dan istilah
 * teknis di mana saja; judul generik sebagai awalan judul atau ringkasan.
 */
export const AI_FORBIDDEN_PHRASES = {
  sapaan: ["halo", "hai", "selamat"],
  pengisi: ["mari", "berikut", "perlu diketahui"],
  samar: ["kategori utama"],
  istilahTeknis: ["skenario pangkas", "skenario pemangkasan", "skenario hemat"],
  judulGenerik: [
    "ringkasan keuangan",
    "ringkasan arus kas",
    "ringkasan analisis",
    "ringkasan umur saldo",
    "kondisi keuangan anda",
  ],
  // K28: model tidak mengetahui penyebab. Sebab hanya ditulis server
  // (penjelasan risiko Runway). Berlaku di semua bidang keluaran AI.
  sebab: ["karena", "berkat", "akibat", "disebabkan", "sehingga"],
} as const;
/**
 * Kata status kesehatan (K28). Bila muncul utuh di teks AI, wajib sama dengan
 * status dari server.
 */
export const AI_STATUS_WORDS = ["sehat", "rawan", "kritis"] as const;
/**
 * Daftar putih placeholder untuk saran DASHBOARD (K28): hanya yang menunjuk ke
 * tindakan ke depan. skenario_n berlaku untuk setiap nomor skenario.
 */
export const AI_DASHBOARD_SARAN_PLACEHOLDERS = [
  "batas_aman_harian",
  "kelebihan_per_hari",
  "skenario_n_pangkas",
  "skenario_n_hemat_per_hari",
] as const;
/**
 * Placeholder total kategori yang tidak ditawarkan di rekomendasi ANALISIS
 * (K35): total yang sudah dibelanjakan bukan target penghematan. Placeholder
 * lain di rekomendasi tetap seperti K28, termasuk nama dan nominal pos.
 */
export const AI_ANALISIS_REKOMENDASI_TANPA = [
  "pengeluaran_primer",
  "pengeluaran_sekunder",
  "pengeluaran_tersier",
] as const;
/**
 * Penjaga rata-rata harian (K35): satu bidang teks AI gagal validasi bila
 * memuat placeholder ini dan frasa di bawahnya sekaligus, tanpa membedakan
 * huruf besar kecil. burn_rate adalah rata-rata pengeluaran, bukan batas aman.
 */
export const AI_BURN_RATE_GUARD = {
  placeholder: "burn_rate",
  frasa: "batas aman",
} as const;
/**
 * Satuan placeholder bernilai harian (K28). Ditempel saat dirender, jadi teks
 * AI tidak boleh menulis salah satu frasa ikutan sesudahnya.
 */
export const AI_DAILY_UNIT = {
  akhiran: "per hari",
  ikutanTerlarang: ["per hari", "sehari", "tiap hari", "setiap hari", "/hari"],
} as const;
/** Pos paling sering baru dilaporkan bila tercatat paling sedikit sekian kali (K27). */
export const AI_FREQUENT_MIN_COUNT = 2;
/** Nama kategori yang wajib muncul di rekomendasi ANALISIS (K27). */
export const AI_CATEGORY_WORDS = ["primer", "sekunder", "tersier"] as const;
/** Target uji langsung isi AI per scope (K27). */
export const AI_LIVE_TEST_TARGETS = {
  panggilanPerScope: 30,
  minimalTampilGemini: 29,
  latensiRerataMs: 4_000,
  latensiTerlamaMs: 25_000,
  maksimalUlangAngkaKartu: 3,
  /** Bila persentase HTTP 503 di atas ini, jalankan blok uji kedua (K28). */
  ambang503Persen: 30,
} as const;
/** Tingkat risiko TINGGI bila runway kurang dari jumlah hari ini (K15). */
export const RISK_HIGH_RUNWAY_DAYS = 7;

// Versi dan waktu
/** Versi engine. Perbedaan dengan nilai tersimpan memicu hitung ulang (7.9). */
export const ENGINE_VERSION = "1.1.0";
/** Zona waktu acuan "hari ini" pada klien dan server (Aturan 3 butir 11). */
export const TIMEZONE = "Asia/Jakarta";
