// Baris tabel Input Manual (PRD 5.2). Isian disimpan sebagai teks seperti
// yang diketik, lalu divalidasi skema Zod bersama per sel.

import type { ExpenseTier, TransactionType } from "@/lib/domain/enums";
import { formatRowIssue, type RowIssueCode } from "@/lib/messages";
import {
  createTransactionInputSchema,
  getIssueCode,
} from "@/lib/schemas/dataset";

import { parseNumberInput } from "./input-parse";

export type ManualRow = {
  /** Kunci React yang stabil, bukan nomor baris. */
  key: string;
  date: string;
  label: string;
  amount: string;
  type: TransactionType | "";
  tier: ExpenseTier | "";
};

export type ManualField = "date" | "label" | "amount" | "type" | "tier";
export type ManualRowErrors = Partial<Record<ManualField, string>>;

const FIELD_OF_PATH: Record<string, ManualField> = {
  date: "date",
  label: "label",
  amount: "amount",
  type: "type",
  expense_tier: "tier",
};

export function emptyManualRow(key: string): ManualRow {
  return { key, date: "", label: "", amount: "", type: "", tier: "" };
}

/** Bentuk masukan skema. Pemasukan selalu tanpa jenis (V-12 dicegah UI). */
export function toRawTransaction(row: ManualRow) {
  return {
    date: row.date,
    label: row.label,
    amount: parseNumberInput(row.amount),
    type: row.type === "" ? undefined : row.type,
    expense_tier: row.type === "PEMASUKAN" || row.tier === "" ? null : row.tier,
  };
}

/** Pesan Lampiran B per sel. `rowNumber` dimulai dari 1. */
export function validateManualRow(
  row: ManualRow,
  rowNumber: number,
  today: string,
): ManualRowErrors {
  const result = createTransactionInputSchema({ today }).safeParse(
    toRawTransaction(row),
  );
  if (result.success) return {};
  const errors: ManualRowErrors = {};
  for (const issue of result.error.issues) {
    const code = getIssueCode(issue);
    const field = FIELD_OF_PATH[String(issue.path[0])];
    if (!code || !field || code === "V-14" || code.startsWith("F-")) continue;
    errors[field] = formatRowIssue(code as RowIssueCode, {
      row: rowNumber,
      value: row.date,
    });
  }
  return errors;
}
