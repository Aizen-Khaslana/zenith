// Dataset uji untuk modul AI. Label sengaja unik agar kebocoran mudah dideteksi.
import { buildAiInputs, type AiInputs, type WarningCode } from "../payload";
import { analyzeDataset } from "@/lib/engine/analytics";
import type { TransactionWithLabel } from "@/lib/engine/boncos";

export const SECRET_LABELS = [
  "Kopi Rahasia Zeta",
  "Kos Bulanan Omega",
  "Langganan Streaming Kappa",
  "Ojek Kampus Sigma",
  "Fotokopi Modul Lambda",
  "Nonton Konser Theta",
];

export const LONG_LABEL =
  "Belanja bulanan di minimarket dekat kos yang sangat panjang sekali namanya sampai lewat batas";

export function sampleTransactions(
  labels = SECRET_LABELS,
): TransactionWithLabel[] {
  const rows: TransactionWithLabel[] = [
    {
      date: "2026-11-01",
      label: "Kiriman Orang Tua",
      amount: 2_000_000,
      type: "PEMASUKAN",
      expense_tier: null,
      income_source: "INTERNAL",
    },
    {
      date: "2026-11-10",
      label: "Honor Asisten",
      amount: 300_000,
      type: "PEMASUKAN",
      expense_tier: null,
      income_source: "EKSTERNAL",
    },
  ];
  const tiers = [
    "TERSIER",
    "PRIMER",
    "SEKUNDER",
    "PRIMER",
    "PRIMER",
    "TERSIER",
  ] as const;
  labels.forEach((label, i) => {
    for (let d = 0; d < 3; d++) {
      rows.push({
        date: `2026-11-${String(2 + i * 3 + d).padStart(2, "0")}`,
        label,
        amount: 25_000 * (i + 1) + d * 1_000,
        type: "PENGELUARAN",
        expense_tier: tiers[i % tiers.length]!,
        income_source: null,
      });
    }
  });
  return rows;
}

export function sampleInputs(
  opts: {
    transactions?: TransactionWithLabel[];
    openingBalance?: number;
    warningCodes?: WarningCode[];
  } = {},
): AiInputs {
  const transactions = opts.transactions ?? sampleTransactions();
  const openingBalance = opts.openingBalance ?? 100_000;
  const r = analyzeDataset({ openingBalance, transactions });
  return buildAiInputs({
    analytics: r,
    openingBalance,
    transactions,
    warningCodes: opts.warningCodes ?? ["W-04"],
  });
}
