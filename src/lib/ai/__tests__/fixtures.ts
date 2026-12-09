// Dataset uji untuk modul AI. Label sengaja unik agar kebocoran mudah dideteksi.
import { buildAiInputs, type AiInputs, type WarningCode } from "../payload";
import { AI_OUTPUT_LIMITS } from "@/lib/config/constants";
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

export type Condition = "SEHAT" | "RAWAN" | "KRITIS";

// Pemasukan internal per kondisi. RAWAN memakai angka direktori "Percobaan 1"
// (docs/Kritik-Desain-Dashboard-v2.md bagian 1.2): saldo awal Rp70.000,
// pemasukan Rp7.885.004, pengeluaran Rp6.327.000, saldo Rp1.628.004.
const INTERNAL_INCOME: Record<Condition, number> = {
  SEHAT: 9_000_000,
  RAWAN: 7_000_000,
  KRITIS: 4_000_000,
};
const EXTERNAL_INCOME = 885_004;
export const CONDITION_OPENING_BALANCE = 70_000;

const RECURRING = [
  { label: "Makan siang kantin", tier: "PRIMER", count: 20, amount: 25_000 },
  { label: "Kopi susu", tier: "TERSIER", count: 15, amount: 18_000 },
  { label: "Ojek kampus", tier: "SEKUNDER", count: 15, amount: 15_000 },
  { label: "Pulsa data", tier: "SEKUNDER", count: 2, amount: 50_000 },
  { label: "Nonton bioskop", tier: "TERSIER", count: 3, amount: 60_000 },
] as const;

/** Satu bulan data (November 2026), 59 baris, pengeluaran Rp6.327.000. */
export function conditionTransactions(
  condition: Condition,
): TransactionWithLabel[] {
  const day = (d: number) => `2026-11-${String(d).padStart(2, "0")}`;
  const rows: TransactionWithLabel[] = [
    {
      date: day(1),
      label: "Kiriman orang tua",
      amount: INTERNAL_INCOME[condition],
      type: "PEMASUKAN",
      expense_tier: null,
      income_source: "INTERNAL",
    },
    {
      date: day(15),
      label: "Honor asisten lab",
      amount: EXTERNAL_INCOME,
      type: "PEMASUKAN",
      expense_tier: null,
      income_source: "EKSTERNAL",
    },
    {
      date: day(2),
      label: "Bayar kos",
      amount: 2_052_000,
      type: "PENGELUARAN",
      expense_tier: "PRIMER",
      income_source: null,
    },
    {
      date: day(20),
      label: "Makan malam soto",
      amount: 3_000_000,
      type: "PENGELUARAN",
      expense_tier: "PRIMER",
      income_source: null,
    },
  ];
  for (const item of RECURRING) {
    for (let i = 0; i < item.count; i++) {
      rows.push({
        date: day(1 + (((i * 30) / item.count) | 0)),
        label: item.label,
        amount: item.amount,
        type: "PENGELUARAN",
        expense_tier: item.tier,
        income_source: null,
      });
    }
  }
  return rows;
}

export function conditionInputs(condition: Condition): AiInputs {
  return sampleInputs({
    transactions: conditionTransactions(condition),
    openingBalance: CONDITION_OPENING_BALANCE,
    warningCodes: ["W-04"],
  });
}

// K36: jumlah butir minimum naik menjadi 2. Tes aturan isi biasanya memakai
// satu butir uji; butir netral (tanpa placeholder nominal) ditambahkan di
// belakang sampai minimum, sehingga indeks butir uji tetap 0.
const PAD_ITEMS = {
  poin: {
    ikon: "TREN",
    teks: "Pengeluaran harian cenderung {arah_tren} selama periode ini.",
  },
  temuan: {
    judul: "Sekunder paling ringan",
    detail: "Belanja Sekunder paling kecil di antara kategori.",
  },
  rekomendasi: {
    aksi: "Catat setiap belanja Tersier sebelum membayar.",
  },
  langkah: { aksi: "Catat setiap belanja Tersier sebelum membayar." },
} as const;

const PAD_MIN = {
  poin: AI_OUTPUT_LIMITS.DASHBOARD.poinMin,
  temuan: AI_OUTPUT_LIMITS.ANALISIS.temuanMin,
  rekomendasi: AI_OUTPUT_LIMITS.ANALISIS.rekomendasiMin,
  langkah: AI_OUTPUT_LIMITS.RUNWAY.langkahMin,
} as const;

/** Tambah butir netral sampai jumlah minimum pada setiap daftar keluaran. */
export function padToMin<T extends Record<string, unknown>>(output: T): T {
  const out: Record<string, unknown> = { ...output };
  for (const key of Object.keys(PAD_ITEMS) as (keyof typeof PAD_ITEMS)[]) {
    const list = out[key];
    if (!Array.isArray(list)) continue;
    const padded: unknown[] = [...(list as unknown[])];
    while (padded.length < PAD_MIN[key]) padded.push(PAD_ITEMS[key]);
    out[key] = padded;
  }
  return out as T;
}
