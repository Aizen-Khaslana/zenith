// Pesan kesalahan dan peringatan (PRD Lampiran B).
import type { BasicWarning } from "@/lib/engine/warnings";
import { formatLongDate } from "@/lib/format/date";

export const AUTH_MESSAGES = {
  "A-01": "Masuk dengan Google tidak berhasil. Silakan coba lagi.",
  "A-02": "Keluar tidak berhasil. Silakan coba lagi.",
} as const;

/** Kesalahan validasi tanpa nomor baris (Lampiran B). */
export const VALIDATION_MESSAGES = {
  "V-16": "Nama direktori wajib diisi, maksimal 100 karakter.",
} as const;

/** Peringatan non-blokir. {D_max} ditulis sebagai tanggal panjang (K-70). */
export const WARNING_MESSAGES = {
  "W-01": ({ dMax }: { dMax: string }) =>
    `Transaksi terakhir bertanggal ${formatLongDate(dMax)}. Prediksi dihitung terhadap tanggal tersebut, bukan hari ini.`,
  "W-02": ({ dayCount }: { dayCount: number }) =>
    `Periode data hanya ${dayCount} hari. Hasil lebih akurat bila data mencakup satu siklus uang saku penuh (sekitar satu bulan).`,
} as const;

export function formatBasicWarning(warning: BasicWarning): string {
  switch (warning.code) {
    case "W-01":
      return WARNING_MESSAGES["W-01"](warning);
    case "W-02":
      return WARNING_MESSAGES["W-02"](warning);
  }
}
