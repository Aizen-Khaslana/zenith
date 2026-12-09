// Konstanta tampilan Sesi B2. Hanya memengaruhi penyajian (skala sumbu, jarak
// label), tidak pernah hasil hitung engine. Konstanta hitung tetap di
// constants.ts (PRD Lampiran C).

/**
 * Sumbu Y grafik tren (KD-4). Batas atas mengikuti persentil ini dari
 * pengeluaran harian, sehingga mayoritas hari terlihat jelas.
 */
export const TREND_AXIS_PERCENTILE = 0.9;

/**
 * Batang dipotong hanya bila nilai terbesar lebih dari kelipatan ini dari
 * persentil di atas. Di bawahnya sumbu memuat semua batang apa adanya.
 */
export const TREND_OUTLIER_RATIO = 2;

/** Ruang kosong di atas nilai acuan sumbu, dalam kelipatan. */
export const TREND_AXIS_HEADROOM = 1.15;

/** Jumlah selang garis sumbu paling banyak (KD-21). */
export const TREND_AXIS_MAX_INTERVALS = 4;

/**
 * Kelipatan langkah sumbu. Tanpa 2,5 agar label ringkas tidak dibulatkan,
 * misalnya Rp2,25jt tidak tampil sebagai Rp2,3jt (KD-21).
 */
export const TREND_AXIS_STEP_FACTORS = [1, 2, 5] as const;

/**
 * Label garis waktu runway diletakkan di bawah titiknya (KD-9) bila jarak
 * antartitik minimal sekian persen lebar garis. Lebih rapat dari itu, label
 * kembali ke susunan daftar agar tidak bertumpuk.
 */
export const TIMELINE_LABEL_MIN_GAP_PERCENT = 30;

/**
 * Batas teknis kotak isian nominal (KD-5, B2.1 T6): sepuluh digit, masih jauh
 * di bawah Number.MAX_SAFE_INTEGER. Batas data (MAX_AMOUNT di constants.ts,
 * divalidasi Zod di server) berlaku terpisah dan ditampilkan sebagai pesan.
 */
export const NOMINAL_INPUT_MAX_DIGITS = 10;

/** Slider Simulasi: rentang geser saja, tidak membatasi kotak isian (T6). */
export const SIM_AMOUNT_SLIDER_MIN = 100_000;
export const SIM_AMOUNT_SLIDER_MAX = 20_000_000;
export const SIM_AMOUNT_SLIDER_STEP = 50_000;
export const SIM_DAYS_SLIDER_MIN = 7;
export const SIM_DAYS_SLIDER_MAX = 365;

/** Grafik tren: lebar area label sumbu Y dan margin kanan, dalam piksel. */
export const TREND_Y_AXIS_WIDTH_PX = 64;
export const TREND_CHART_RIGHT_MARGIN_PX = 8;
/** Margin atas grafik tanpa label batang terpotong. */
export const TREND_CHART_BASE_TOP_MARGIN_PX = 12;

/**
 * Label nominal batang terpotong (KD-4, B2.1 T5): jarak dari ujung batang,
 * tinggi satu baris label, perkiraan lebar satu karakter 12px tebal, jarak
 * minimal antarlabel, dan jumlah baris bertingkat paling banyak.
 */
export const CLIP_LABEL_GAP_PX = 8;
export const CLIP_LABEL_LINE_PX = 16;
export const CLIP_LABEL_CHAR_PX = 7;
export const CLIP_LABEL_MIN_SPACING_PX = 6;
export const CLIP_LABEL_MAX_ROWS = 2;

/** Satu megabita dalam bita, untuk menampilkan batas ukuran berkas unggah. */
export const BYTES_PER_MEGABYTE = 1_048_576;

/** InfoTip (K32): jarak popover dari pemicu dan jarak aman dari tepi layar. */
export const INFO_TIP_SIDE_OFFSET_PX = 4;
export const INFO_TIP_VIEWPORT_MARGIN_PX = 16;
/** Jeda sebelum InfoTip terbuka saat diarahkan penunjuk (bawaan Base UI 300). */
export const INFO_TIP_HOVER_DELAY_MS = 300;
