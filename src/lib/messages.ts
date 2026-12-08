// Pesan kesalahan dan peringatan (PRD Lampiran B).
import { MAX_DIRECTORIES_PER_USER } from "@/lib/config/constants";
import type { BasicWarning } from "@/lib/engine/warnings";
import { formatLongDate } from "@/lib/format/date";
import { formatDecimal } from "@/lib/format/number";

const formatThousands = (value: number) => formatDecimal(value, 0);

/** Pesan batas direktori (Lampiran B, AC-01.11), kode tRPC TOO_MANY_REQUESTS. */
export const DIRECTORY_LIMIT_MESSAGE = `Batas ${MAX_DIRECTORIES_PER_USER} direktori tercapai. Hapus satu direktori untuk menambah yang baru.`;

export const AUTH_MESSAGES = {
  "A-01": "Masuk dengan Google tidak berhasil. Silakan coba lagi.",
  "A-02": "Keluar tidak berhasil. Silakan coba lagi.",
} as const;

/** Kesalahan validasi tanpa nomor baris (Lampiran B). */
export const VALIDATION_MESSAGES = {
  "V-15": "Target harus bilangan bulat lebih dari 0.",
  "V-16": "Nama direktori wajib diisi, maksimal 100 karakter.",
  "V-17": "Target hari harus bilangan bulat, 1 sampai 1.825.",
  "V-18": "Nama target wajib diisi, maksimal 60 karakter.",
} as const;

/** Kesalahan per baris V-01 sampai V-13. {n} nomor baris, {nilai} isi sel. */
const ROW_MESSAGES = {
  "V-01": "Tanggal wajib diisi.",
  "V-02": 'Tanggal "{nilai}" tidak valid. Gunakan format YYYY-MM-DD.',
  "V-03": "Tanggal tidak boleh melebihi hari ini.",
  "V-04": "Nama Transaksi wajib diisi.",
  "V-05": "Nama Transaksi maksimal 100 karakter.",
  "V-06": "Nominal harus berupa angka.",
  "V-07": "Nominal harus lebih dari 0.",
  "V-08": "Nominal harus bilangan bulat rupiah.",
  "V-09": "Nominal melebihi batas 999.999.999.",
  "V-10": "Tipe harus Pemasukan atau Pengeluaran.",
  "V-11": "Jenis Pengeluaran wajib diisi (Primer, Sekunder, atau Tersier).",
  "V-12": "Jenis Pengeluaran harus dikosongkan untuk Pemasukan.",
  "V-13": "Jenis Pengeluaran harus Primer, Sekunder, atau Tersier.",
} as const;

export type RowIssueCode = keyof typeof ROW_MESSAGES;

export function formatRowIssue(
  code: RowIssueCode,
  { row, value }: { row: number; value: string },
): string {
  return `Baris ${row}: ${ROW_MESSAGES[code].replace("{nilai}", value)}`;
}

/** Kesalahan tingkat dataset dan file (Lampiran B). */
export const DATASET_MESSAGES = {
  "V-14": "Saldo Kas Awal harus bilangan bulat, 0 sampai 999.999.999.",
  "F-01": "Format file tidak didukung. Gunakan file .xlsx, .xls, atau .csv.",
  "F-02": "Ukuran file melebihi 5 MB.",
  "F-03": (missing: readonly string[]) =>
    `Header tidak lengkap. Header yang hilang: ${missing.join(", ")}.`,
  "F-05": (count: number) =>
    `Jumlah baris data harus 1 sampai 5.000. File Anda memuat ${formatThousands(count)} baris.`,
  "F-08":
    "Rentang tanggal melebihi 366 hari. Pisahkan data per periode lalu unggah terpisah.",
} as const;

/** Peringatan non-blokir. {D_max} ditulis sebagai tanggal panjang (K-70). */
export const WARNING_MESSAGES = {
  "W-01": ({ dMax }: { dMax: string }) =>
    `Transaksi terakhir bertanggal ${formatLongDate(dMax)}. Prediksi dihitung terhadap tanggal tersebut, bukan hari ini.`,
  "W-02": ({ dayCount }: { dayCount: number }) =>
    `Periode data hanya ${dayCount} hari. Hasil lebih akurat bila data mencakup satu siklus uang saku penuh (sekitar satu bulan).`,
  "W-03": () =>
    "Data pengeluaran belum cukup untuk membentuk tren (minimal 3 hari berbeda yang memiliki pengeluaran). Prediksi tanggal habis tidak tersedia.",
  "W-04": () =>
    "Prediksi mengasumsikan pola pengeluaran pada periode ini berlanjut dan tidak memperhitungkan pemasukan baru.",
} as const;

export function formatBasicWarning(warning: BasicWarning): string {
  switch (warning.code) {
    case "W-01":
      return WARNING_MESSAGES["W-01"](warning);
    case "W-02":
      return WARNING_MESSAGES["W-02"](warning);
  }
}
