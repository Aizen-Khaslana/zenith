// Logika tampilan murni untuk editor Sheets (B3). Tanpa React dan tanpa
// mengubah data yang dikirim: nominal tetap bilangan bulat biasa.

import { formatDecimal } from "@/lib/format/number";
import { formatRupiah } from "@/lib/format/rupiah";
import { formatRowIssue, type RowIssueCode } from "@/lib/messages";

/**
 * Teks nominal di state baris menjadi nilai NominalInput (KD-23). Hanya digit
 * murni yang dianggap angka; isi lain (misalnya dari berkas) menjadi null
 * dan ditandai lewat pesan galat baris.
 */
export function amountTextToInputValue(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const value = Number(trimmed);
  return Number.isSafeInteger(value) ? value : null;
}

/** Nilai NominalInput kembali ke teks state baris. */
export function inputValueToAmountText(value: number | null): string {
  return value === null ? "" : String(value);
}

/** Pesan batas nominal. null bila kosong atau masih dalam batas. */
export function overLimitMessage(
  value: number | null,
  max: number,
  subject: string,
): string | null {
  if (value === null || value <= max) return null;
  return `${subject} maksimal ${formatRupiah(max)}. Kurangi angkanya agar dapat disimpan.`;
}

/** Baris yang nama dan nominalnya masih kosong. */
export function isBlankRow(row: { label: string; amount: string }): boolean {
  return row.label.trim() === "" && row.amount.trim() === "";
}

/** Jumlah baris yang sudah berisi, untuk peringatan unggah (KD-27). */
export function countFilledRows(
  rows: readonly { label: string; amount: string }[],
): number {
  return rows.filter((r) => !isBlankRow(r)).length;
}

/**
 * Pesan galat satu baris (V-01 sampai V-13). Baris kosong cukup satu pesan.
 * Nominal yang bukan angka bulat dari berkas ditampilkan isi aslinya agar
 * pengguna tahu apa yang perlu diketik ulang.
 */
export function rowIssueMessages(
  row: { label: string; amount: string; date: string },
  rowNumber: number,
  codes: readonly RowIssueCode[],
): string[] {
  if (codes.length === 0) return [];
  if (isBlankRow(row)) {
    return [
      `Baris ${rowNumber}: masih kosong. Isi nama dan nominal, atau hapus baris ini.`,
    ];
  }
  const unique = [...new Set(codes)];
  const messages = unique.map((code) =>
    formatRowIssue(code, { row: rowNumber, value: row.date }),
  );
  const amount = row.amount.trim();
  if (amount !== "" && amountTextToInputValue(amount) === null) {
    messages.push(`Baris ${rowNumber}: isi nominal asal "${amount}".`);
  }
  return messages;
}

/** Keterangan di area unggah: berkas menggantikan isi tabel (KD-27). */
export function uploadReplaceNote(filledRows: number, saveLabel: string) {
  const first =
    filledRows === 0
      ? "Isi berkas akan mengisi tabel transaksi."
      : `Isi berkas akan menggantikan ${formatDecimal(filledRows, 0)} baris di tabel.`;
  return `${first} Perubahan baru tersimpan setelah Anda menekan ${saveLabel}.`;
}

const ROW_ISSUE_CODE = /^V-(0[1-9]|1[0-3])$/;

/** Kode isu skema yang berlaku per baris (V-01 sampai V-13), selain itu null. */
export function toRowIssueCode(code: string | null): RowIssueCode | null {
  return code !== null && ROW_ISSUE_CODE.test(code)
    ? (code as RowIssueCode)
    : null;
}

export type EditorSnapshotInput = {
  name: string;
  theme: string;
  openingBalance: number | null;
  rows: readonly {
    date: string;
    label: string;
    amount: string;
    type: string;
    expense_tier: string;
    income_source: string;
  }[];
};

/**
 * Sidik isi editor untuk mendeteksi perubahan belum tersimpan (K32).
 * Mencakup nama, tema, saldo awal, dan isi setiap baris tabel menurut
 * urutannya. Id baris tidak ikut, sehingga baris kosong awal yang dibuat
 * ulang tetap dianggap sama. Isian input cepat yang belum ditambahkan ke
 * tabel tidak dihitung.
 */
export function editorSnapshot(input: EditorSnapshotInput): string {
  return JSON.stringify([
    input.name,
    input.theme,
    input.openingBalance,
    input.rows.map((r) => [
      r.date,
      r.label,
      r.amount,
      r.type,
      r.expense_tier,
      r.income_source,
    ]),
  ]);
}
