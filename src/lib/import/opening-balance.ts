// Isian Saldo Kas Awal (PRD 5.2 langkah 6): opsional, bawaan 0, aturan V-14.

import { DATASET_MESSAGES } from "@/lib/messages";
import { openingBalanceSchema } from "@/lib/schemas/dataset";

import { parseNumberInput } from "./input-parse";

export type OpeningBalanceReading =
  | { value: number; error: null }
  | { value: null; error: string };

export function readOpeningBalance(text: string): OpeningBalanceReading {
  const result = openingBalanceSchema.safeParse(parseNumberInput(text) ?? 0);
  return result.success
    ? { value: result.data, error: null }
    : { value: null, error: DATASET_MESSAGES["V-14"] };
}
