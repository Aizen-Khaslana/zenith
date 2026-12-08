// Normalisasi sel berkas impor (PRD 6.3). Fungsi murni tanpa Date atau zona
// waktu perangkat, sehingga hasilnya sama di browser mana pun.

import { addDays } from "@/lib/date/calendar";

import { parseNumberInput } from "./input-parse";

/** Hari ke-0 serial tanggal Excel (sistem 1900, sudah memperhitungkan bug 1900). */
const EXCEL_EPOCH = "1899-12-30";

const DMY_DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;

/** Karakter awal yang dapat memicu formula pada spreadsheet (AC-01.13). */
const FORMULA_PREFIX = /^[=+\-@]+/;

export function toScalarText(val: unknown): string {
  if (typeof val === "string") return val.trim();
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return "";
}

/**
 * Tanggal sel menjadi teks YYYY-MM-DD.
 * - Angka dianggap serial tanggal Excel dan dikonversi dengan aritmetika
 *   kalender, sehingga tidak bergeser sehari di zona Asia/Jakarta.
 * - Teks DD/MM/YYYY dibaca hari, bulan, tahun. Validitas kalender (misalnya
 *   31/02/2026) diperiksa skema Zod (V-02).
 * - Teks lain dikembalikan apa adanya agar skema memberi kode yang tepat.
 */
export function normalizeDateValue(val: unknown): string {
  if (typeof val === "number") {
    if (!Number.isFinite(val) || val < 1) return String(val);
    return addDays(EXCEL_EPOCH, Math.floor(val));
  }
  const text = toScalarText(val);
  const dmy = DMY_DATE.exec(text);
  if (dmy) {
    const [, day = "", month = "", year = ""] = dmy;
    return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  }
  return text;
}

/**
 * Nominal sel menurut PRD 6.3: awalan "Rp" dan spasi dibuang, titik hanya
 * pemisah ribuan bila membentuk kelompok tiga digit, dan koma sebagai tanda
 * desimal. Hasil desimal (misalnya 15000,50) tetap dikembalikan sebagai angka
 * agar skema menolaknya dengan V-08. Teks yang tidak dikenali (misalnya "1.5"
 * atau "18k") dikembalikan apa adanya agar skema memberi kode V-06 atau V-08.
 */
export function normalizeAmountValue(val: unknown): string | number {
  if (typeof val === "number") return val;
  const text = toScalarText(val);
  if (text === "") return "";
  const parsed = parseNumberInput(text.replace(/\s+/g, ""));
  return parsed ?? "";
}

/**
 * Isian Nominal pada sel editor menjadi angka untuk divalidasi. Hanya bentuk
 * angka polos (opsional tanda minus dan desimal bertitik, seperti nilai input
 * bertipe number) yang dikenali. Bentuk lain menjadi NaN sehingga ditolak V-06.
 */
export function amountTextToNumber(text: string): number {
  const trimmed = text.trim();
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) return Number.NaN;
  return Number(trimmed);
}

/**
 * Nama Transaksi: spasi tepi dibuang, spasi ganda dijadikan satu, dan karakter
 * awal `=`, `+`, `-`, atau `@` dihapus (PRD 6.3, AC-01.13).
 */
export function normalizeLabel(val: unknown): string {
  const collapsed = toScalarText(val).replace(/\s+/g, " ");
  return collapsed.replace(FORMULA_PREFIX, "").trim();
}
