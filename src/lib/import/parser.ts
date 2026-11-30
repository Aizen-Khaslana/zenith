// Parser CSV (papaparse) dan Excel (xlsx) untuk halaman Sheets (Master Spec 2.B).
// Normalisasi case-insensitive untuk kolom Tipe dan Jenis/Sumber, lalu
// divalidasi oleh skema Zod pada langkah berikutnya.

import Papa from "papaparse";
import * as XLSX from "xlsx";

import { MAX_ROWS } from "@/lib/config/constants";
import type { FileType } from "@/lib/domain/enums";

export type ParsedRawRow = {
  date: string;
  label: string;
  amount: string | number;
  type: string;
  expense_tier: string | null;
  income_source: string | null;
};

function toScalarText(val: unknown): string {
  if (typeof val === "string") return val.trim();
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  return "";
}

function normalizeDateCell(val: unknown): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const y = val.getUTCFullYear();
    const m = String(val.getUTCMonth() + 1).padStart(2, "0");
    const d = String(val.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  if (typeof val === "number" && Number.isFinite(val)) {
    // Excel serial date (epoch 1899-12-30)
    const utcMs = Math.round((val - 25569) * 86_400_000);
    const dt = new Date(utcMs);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dt.getUTCDate()).padStart(2, "0");
      return `${y}-${m}-${d}`;
    }
  }
  return toScalarText(val);
}

function normalizeAmountCell(val: unknown): string | number {
  if (typeof val === "number") return val;
  if (typeof val !== "string") return toScalarText(val);
  const cleaned = val
    .trim()
    .replace(/^rp\.?\s*/i, "")
    .replace(/\./g, "")
    .replace(/,/g, "");
  if (cleaned === "") return "";
  const num = Number(cleaned);
  return Number.isNaN(num) ? val.trim() : num;
}

function mapRawRecord(record: Record<string, unknown>): ParsedRawRow {
  const byKey = new Map<string, unknown>(
    Object.entries(record).map(([k, v]) => [k.trim().toLowerCase(), v]),
  );
  const values = Object.values(record);

  const rawDate =
    byKey.get("tanggal transaksi") ??
    byKey.get("tanggal") ??
    byKey.get("date") ??
    values[0];
  const rawLabel =
    byKey.get("nama transaksi") ??
    byKey.get("keterangan") ??
    byKey.get("label") ??
    values[1];
  const rawAmount =
    byKey.get("nominal") ??
    byKey.get("nominal transaksi") ??
    byKey.get("amount") ??
    values[2];
  const rawType =
    byKey.get("tipe") ??
    byKey.get("tipe transaksi") ??
    byKey.get("type") ??
    values[3];
  const rawFifth =
    byKey.get("jenis pengeluaran / sumber pemasukan") ??
    byKey.get("jenis pengeluaran") ??
    byKey.get("jenis") ??
    byKey.get("kategori") ??
    byKey.get("expense_tier") ??
    values[4];
  const rawSourceExplicit =
    byKey.get("sumber pemasukan") ?? byKey.get("income_source");

  const upperType = toScalarText(rawType).toUpperCase();
  const normalizedType =
    upperType === "PEMASUKAN" || upperType === "PENGELUARAN"
      ? upperType
      : toScalarText(rawType);

  const upperFifth = toScalarText(rawFifth).toUpperCase();
  const upperExplicitSource = toScalarText(rawSourceExplicit).toUpperCase();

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
    date: normalizeDateCell(rawDate),
    label: toScalarText(rawLabel),
    amount: normalizeAmountCell(rawAmount),
    type: normalizedType,
    expense_tier,
    income_source,
  };
}

export async function parseSpreadsheetFile(
  file: File,
  fileType: Exclude<FileType, "MANUAL">,
): Promise<ParsedRawRow[]> {
  if (fileType === "CSV") {
    const text = await file.text();
    const res = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true,
    });
    return res.data.slice(0, MAX_ROWS + 1).map(mapRawRecord);
  }

  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = wb.Sheets[firstSheetName];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: "",
  });
  return rows.slice(0, MAX_ROWS + 1).map(mapRawRecord);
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
  const out = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
