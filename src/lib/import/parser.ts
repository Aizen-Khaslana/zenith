// Parser CSV (papaparse) dan Excel (xlsx) untuk halaman Sheets (PRD 6.3).
// Header dicocokkan berdasarkan nama (tanpa membedakan huruf besar atau kecil),
// header yang hilang dilaporkan dengan F-03, lalu setiap sel dinormalisasi
// dan divalidasi oleh skema Zod pada langkah berikutnya.

import Papa from "papaparse";
import * as XLSX from "xlsx";

import { MAX_ROWS } from "@/lib/config/constants";
import type { FileType } from "@/lib/domain/enums";

import {
  normalizeAmountValue,
  normalizeDateValue,
  normalizeLabel,
  toScalarText,
} from "./normalize";

export type ParsedRawRow = {
  date: string;
  label: string;
  amount: string | number;
  type: string;
  expense_tier: string | null;
  income_source: string | null;
};

export type ParseResult =
  | { ok: true; rows: ParsedRawRow[] }
  | { ok: false; code: "F-03"; missing: string[] };

type FieldKey = "date" | "label" | "amount" | "type" | "fifth";

/** Header wajib beserta nama lain yang diterima (urutan kolom bebas). */
const REQUIRED_HEADERS: readonly {
  key: FieldKey;
  name: string;
  aliases: readonly string[];
}[] = [
  {
    key: "date",
    name: "Tanggal Transaksi",
    aliases: ["tanggal transaksi", "tanggal", "date"],
  },
  {
    key: "label",
    name: "Nama Transaksi",
    aliases: ["nama transaksi", "keterangan", "label"],
  },
  {
    key: "amount",
    name: "Nominal",
    aliases: ["nominal", "nominal transaksi", "amount"],
  },
  { key: "type", name: "Tipe", aliases: ["tipe", "tipe transaksi", "type"] },
  {
    key: "fifth",
    name: "Jenis Pengeluaran / Sumber Pemasukan",
    aliases: [
      "jenis pengeluaran / sumber pemasukan",
      "jenis pengeluaran",
      "jenis",
      "kategori",
      "expense_tier",
    ],
  },
];

/** Kolom opsional untuk sumber pemasukan yang ditulis terpisah. */
const SOURCE_ALIASES = ["sumber pemasukan", "income_source"];

const normalizeHeader = (header: unknown) => toScalarText(header).toLowerCase();

type HeaderMap = { fields: Record<FieldKey, string>; source: string | null };

/**
 * Memetakan header berkas ke kolom yang dibutuhkan. Mengembalikan nama header
 * yang hilang bila ada, tanpa jatuh ke posisi kolom.
 */
export function resolveHeaders(
  headers: readonly unknown[],
): { ok: true; map: HeaderMap } | { ok: false; missing: string[] } {
  const original = new Map<string, string>();
  for (const header of headers) {
    const key = normalizeHeader(header);
    if (key !== "" && !original.has(key)) original.set(key, String(header));
  }
  const fields: Partial<Record<FieldKey, string>> = {};
  const missing: string[] = [];
  for (const required of REQUIRED_HEADERS) {
    const found = required.aliases.find((alias) => original.has(alias));
    if (found === undefined) missing.push(required.name);
    else fields[required.key] = original.get(found)!;
  }
  if (missing.length > 0) return { ok: false, missing };
  const sourceAlias = SOURCE_ALIASES.find((alias) => original.has(alias));
  return {
    ok: true,
    map: {
      fields: fields as Record<FieldKey, string>,
      source: sourceAlias ? original.get(sourceAlias)! : null,
    },
  };
}

export function mapRawRecord(
  record: Record<string, unknown>,
  { fields, source }: HeaderMap,
): ParsedRawRow {
  const upperType = toScalarText(record[fields.type]).toUpperCase();
  const normalizedType =
    upperType === "PEMASUKAN" || upperType === "PENGELUARAN"
      ? upperType
      : toScalarText(record[fields.type]);

  const upperFifth = toScalarText(record[fields.fifth]).toUpperCase();
  const upperExplicitSource =
    source === null ? "" : toScalarText(record[source]).toUpperCase();

  let expense_tier: string | null = null;
  let income_source: string | null = null;

  if (normalizedType === "PEMASUKAN") {
    if (upperExplicitSource) {
      income_source = upperExplicitSource;
    } else if (upperFifth !== "") {
      income_source = upperFifth;
    }
  } else {
    expense_tier = upperFifth === "" ? null : upperFifth;
  }

  return {
    date: normalizeDateValue(record[fields.date]),
    label: normalizeLabel(record[fields.label]),
    amount: normalizeAmountValue(record[fields.amount]),
    type: normalizedType,
    expense_tier,
    income_source,
  };
}

function toResult(
  headers: readonly unknown[],
  records: readonly Record<string, unknown>[],
): ParseResult {
  const resolved = resolveHeaders(headers);
  if (!resolved.ok) {
    return { ok: false, code: "F-03", missing: resolved.missing };
  }
  return {
    ok: true,
    rows: records
      .slice(0, MAX_ROWS + 1)
      .map((record) => mapRawRecord(record, resolved.map)),
  };
}

export async function parseSpreadsheetFile(
  file: File,
  fileType: Exclude<FileType, "MANUAL">,
): Promise<ParseResult> {
  if (fileType === "CSV") {
    const text = await file.text();
    const res = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: "greedy",
    });
    return toResult(res.meta.fields ?? [], res.data);
  }

  const buffer = await file.arrayBuffer();
  // cellDates tidak dipakai: sel tanggal dibaca sebagai serial Excel lalu
  // dikonversi dengan aritmetika kalender (PRD 6.3), bukan objek Date lokal.
  const wb = XLSX.read(buffer, { type: "array" });
  const firstSheetName = wb.SheetNames[0];
  const sheet = firstSheetName ? wb.Sheets[firstSheetName] : undefined;
  if (!sheet) return toResult([], []);
  const headerRow =
    XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1 })[0] ?? [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });
  return toResult(headerRow, rows);
}

const TEMPLATE_HEADERS = [
  "Tanggal Transaksi",
  "Nama Transaksi",
  "Nominal",
  "Tipe",
  "Jenis Pengeluaran / Sumber Pemasukan",
];

const TEMPLATE_SAMPLE_ROWS = [
  ["2026-11-01", "Uang saku bulanan", 2000000, "PEMASUKAN", "INTERNAL"],
  ["2026-11-01", "Bayar kos bulanan", 750000, "PENGELUARAN", "PRIMER"],
  ["2026-11-01", "Makan siang warteg", 18000, "PENGELUARAN", "PRIMER"],
  ["2026-11-02", "Makan malam pecel lele", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-02", "Bensin motor", 30000, "PENGELUARAN", "PRIMER"],
  ["2026-11-03", "Paket data internet", 65000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-03", "Makan siang", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-04", "Fotokopi modul kuliah", 15000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-04", "Nasi goreng malam", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-05", "Nongkrong kafe", 55000, "PENGELUARAN", "TERSIER"],
  ["2026-11-05", "Makan siang", 18000, "PENGELUARAN", "PRIMER"],
  ["2026-11-06", "Laundry kiloan", 35000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-06", "Makan malam", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-07", "Honor asisten praktikum", 300000, "PEMASUKAN", "EKSTERNAL"],
  ["2026-11-07", "Nonton bioskop", 50000, "PENGELUARAN", "TERSIER"],
  ["2026-11-08", "Sarapan bubur ayam", 15000, "PENGELUARAN", "PRIMER"],
  ["2026-11-08", "Kopi susu kekinian", 28000, "PENGELUARAN", "TERSIER"],
  ["2026-11-09", "Makan siang ayam geprek", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-09", "Beli buku catatan", 30000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-10", "Bensin motor", 30000, "PENGELUARAN", "PRIMER"],
  ["2026-11-10", "Makan malam", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-11", "Belanja baju online", 125000, "PENGELUARAN", "TERSIER"],
  ["2026-11-11", "Makan siang", 18000, "PENGELUARAN", "PRIMER"],
  ["2026-11-12", "Langganan streaming", 54000, "PENGELUARAN", "TERSIER"],
  ["2026-11-12", "Isi ulang galon air", 10000, "PENGELUARAN", "PRIMER"],
  ["2026-11-13", "Makan siang", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-13", "Print tugas akhir", 25000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-14", "Nongkrong kafe", 65000, "PENGELUARAN", "TERSIER"],
  ["2026-11-14", "Makan malam", 24000, "PENGELUARAN", "PRIMER"],
  ["2026-11-15", "Freelance desain poster", 250000, "PEMASUKAN", "EKSTERNAL"],
  ["2026-11-15", "Makan siang", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-16", "Laundry kiloan", 30000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-16", "Makan malam", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-17", "Makan siang warteg", 18000, "PENGELUARAN", "PRIMER"],
  ["2026-11-17", "Kopi susu kekinian", 25000, "PENGELUARAN", "TERSIER"],
  ["2026-11-18", "Bensin motor", 30000, "PENGELUARAN", "PRIMER"],
  ["2026-11-18", "Makan malam", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-19", "Pulsa reguler", 25000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-19", "Makan siang", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-20", "Kiriman tambahan orang tua", 300000, "PEMASUKAN", "INTERNAL"],
  ["2026-11-20", "Makan malam soto", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-21", "Nongkrong kafe", 70000, "PENGELUARAN", "TERSIER"],
  ["2026-11-21", "Makan siang", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-22", "Top up game", 50000, "PENGELUARAN", "TERSIER"],
  ["2026-11-22", "Makan malam", 25000, "PENGELUARAN", "PRIMER"],
  ["2026-11-23", "Alat tulis kuliah", 28000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-23", "Makan siang", 18000, "PENGELUARAN", "PRIMER"],
  ["2026-11-24", "Makan malam", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-25", "Bensin motor", 30000, "PENGELUARAN", "PRIMER"],
  ["2026-11-25", "Makan siang", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-26", "Laundry kiloan", 32000, "PENGELUARAN", "SEKUNDER"],
  ["2026-11-26", "Makan malam", 20000, "PENGELUARAN", "PRIMER"],
  ["2026-11-27", "Jual buku bekas", 85000, "PEMASUKAN", "EKSTERNAL"],
  ["2026-11-27", "Nongkrong kafe", 48000, "PENGELUARAN", "TERSIER"],
  ["2026-11-28", "Makan siang", 22000, "PENGELUARAN", "PRIMER"],
  ["2026-11-28", "Camilan malam", 18000, "PENGELUARAN", "TERSIER"],
  ["2026-11-29", "Makan siang & malam", 40000, "PENGELUARAN", "PRIMER"],
  ["2026-11-30", "Isi ulang galon air", 10000, "PENGELUARAN", "PRIMER"],
  ["2026-11-30", "Makan siang penutup bulan", 25000, "PENGELUARAN", "PRIMER"],
];

export function buildCsvTemplateBlob(): Blob {
  const csv = Papa.unparse({
    fields: TEMPLATE_HEADERS,
    data: TEMPLATE_SAMPLE_ROWS,
  });
  return new Blob([csv], { type: "text/csv;charset=utf-8;" });
}

export function buildXlsxTemplateBlob(): Blob {
  const ws = XLSX.utils.aoa_to_sheet([
    TEMPLATE_HEADERS,
    ...TEMPLATE_SAMPLE_ROWS,
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Template Zenith");
  const out = XLSX.write(wb, {
    type: "array",
    bookType: "xlsx",
  }) as ArrayBuffer;
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
