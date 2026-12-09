// Logika tampilan murni untuk editor Sheets (B3). Tanpa React dan tanpa
// mengubah data yang dikirim: nominal tetap bilangan bulat biasa.

import { HEALTHY_RATIO_PERCENT } from "@/lib/config/constants";
import type { HealthStatus } from "@/lib/domain/enums";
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

/**
 * Arti tiap status kesehatan dalam satu kalimat (B1.5). Dipakai kartu
 * Parameter kesehatan di editor Sheets dan judul kartu status di /about,
 * agar kedua tempat memakai kalimat yang sama.
 */
export const HEALTH_PARAMETER_TEXT: Record<HealthStatus, string> = {
  HEALTHY: `Surplus minimal ${HEALTHY_RATIO_PERCENT}% dari pemasukan`,
  CAUTION: `Surplus 0% sampai di bawah ${HEALTHY_RATIO_PERCENT}% dari pemasukan`,
  CRITICAL: "Defisit, pengeluaran melebihi pemasukan",
};

/** Urutan baris kartu Parameter kesehatan. */
export const HEALTH_PARAMETER_ORDER: readonly HealthStatus[] = [
  "HEALTHY",
  "CAUTION",
  "CRITICAL",
];

// B1.5: galat editor hanya tampil setelah pengguna berinteraksi. Aturan dan
// isi pesan validasi tidak berubah; yang diatur hanya kapan galat terlihat.

/** Penanda "seluruh baris sudah disentuh" (baris unggahan atau dari database). */
export const WHOLE_ROW = "*";

/** Kunci sentuh satu sel tabel. */
export function touchKey(rowId: string, field: string): string {
  return `${rowId}:${field}`;
}

/** Kunci sentuh semua sel satu baris. */
export function wholeRowKey(rowId: string): string {
  return touchKey(rowId, WHOLE_ROW);
}

/** Satu kolom isian di luar tabel (nama direktori, saldo awal). */
export function isFieldErrorVisible(
  key: string,
  hasError: boolean,
  touched: ReadonlySet<string>,
  submitted: boolean,
): boolean {
  return hasError && (submitted || touched.has(key));
}

export type RowFieldErrors = {
  id: string;
  /** Nama kolom yang tidak valid menurut skema. */
  fields: ReadonlySet<string>;
};

/**
 * Galat yang boleh terlihat per baris. Sel tampil galat bila tidak valid dan
 * (tombol simpan sudah ditekan, sel itu sudah difokus lalu ditinggalkan, atau
 * seluruh barisnya ditandai tersentuh). Baris tanpa galat terlihat tidak
 * dimuat dalam hasil.
 */
export function visibleErrors(
  errors: readonly RowFieldErrors[],
  touched: ReadonlySet<string>,
  submitted: boolean,
): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  for (const row of errors) {
    if (row.fields.size === 0) continue;
    const whole = submitted || touched.has(wholeRowKey(row.id));
    const shown = new Set(
      [...row.fields].filter(
        (field) => whole || touched.has(touchKey(row.id, field)),
      ),
    );
    if (shown.size > 0) out.set(row.id, shown);
  }
  return out;
}

export type RowsBadge =
  | { kind: "valid"; count: number }
  | { kind: "neutral" }
  | { kind: "error"; count: number };

/**
 * Lencana tabel: hijau bila semua baris valid, merah hanya bila ada galat
 * yang terlihat (jumlah baris bergalat terlihat), selain itu netral.
 */
export function rowsBadge(
  totalRows: number,
  invalidRows: number,
  visibleRows: number,
): RowsBadge {
  if (invalidRows === 0) return { kind: "valid", count: totalRows };
  if (visibleRows > 0) return { kind: "error", count: visibleRows };
  return { kind: "neutral" };
}

/** Urutan kolom tabel, untuk memilih sel bergalat pertama yang difokus. */
export const ROW_FIELD_ORDER = [
  "date",
  "label",
  "amount",
  "type",
  "expense_tier",
  "income_source",
] as const;

/** Id elemen sel tabel, dipakai untuk fokus ke galat pertama. */
export function cellId(rowId: string, field: string): string {
  return `row-${rowId}-${field}`;
}

/** Sel bergalat pertama menurut urutan baris lalu urutan kolom. */
export function firstInvalidCell(
  errors: readonly RowFieldErrors[],
): { rowId: string; field: string } | null {
  for (const row of errors) {
    const field = ROW_FIELD_ORDER.find((f) => row.fields.has(f));
    if (field) return { rowId: row.id, field };
  }
  return null;
}
