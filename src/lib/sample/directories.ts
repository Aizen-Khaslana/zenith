// Data contoh antarmuka (K-88). Satu-satunya sumber angka halaman Dashboard
// dan Direktori Data sampai router tRPC dan database tersedia.
//
// Nilai dasar (7.1, 7.3) dihitung engine dari transaksi D-01 (d01.ts).
// Nilai yang engine-nya belum ada diambil dari PRD Lampiran D: status,
// rasio, regresi, tanggal habis, batas aman, dan pengeluaran harian.
// Rasio disimpan sebagai nilai mentah menurut definisi 7.2; pembulatannya
// pada lapisan tampilan menghasilkan angka Lampiran D (diuji).

import { computeBasics } from "@/lib/engine/basics";
import type { EngineResult, SafeLimit } from "@/lib/engine/types";

import { D01_OPENING_BALANCE, D01_TRANSACTIONS } from "./d01";

export type DailyExpense = { date: string; amount: number };

export type SampleDataset = {
  fileName: string;
  /** Tanggal impor, penentu direktori bawaan Dashboard (PRD 5.3). */
  importedAt: string;
  openingBalance: number;
  transactions: typeof D01_TRANSACTIONS;
  analytics: EngineResult;
  /** Deret y_t PRD 7.4 untuk grafik tren. Engine dibuat WP-06. */
  dailyExpenses: readonly DailyExpense[];
  safeLimit: SafeLimit;
};

export type SampleDirectory = {
  id: string;
  name: string;
  /** directories.updated_at, YYYY-MM-DD. */
  updatedAt: string;
  dataset: SampleDataset | null;
};

const d01Basics = computeBasics({
  openingBalance: D01_OPENING_BALANCE,
  transactions: D01_TRANSACTIONS,
});

const d01Analytics: EngineResult = {
  ...d01Basics,
  // Lampiran D D-01: NCF 23,6% SEHAT, ρ 34,6; 16,1; 49,3.
  ncfRatio:
    (d01Basics.totalIncome - d01Basics.totalExpense) / d01Basics.totalIncome,
  healthStatus: "HEALTHY",
  ratioPrimer: d01Basics.expensePrimer / d01Basics.totalExpense,
  ratioSekunder: d01Basics.expenseSekunder / d01Basics.totalExpense,
  ratioTersier: d01Basics.expenseTersier / d01Basics.totalExpense,
  // Lampiran D D-01: m 4.885,71, c 58.857,14, DIPREDIKSI n = 5.
  regressionStatus: "DIPREDIKSI",
  slopeM: 4_885.71,
  interceptC: 58_857.14,
  depletionDate: "2026-11-19",
  isSaldoSekarat: false,
  sekaratReason: null,
};

// Lampiran D: pengeluaran harian D-01 untuk t = 1 sampai 14.
const D01_DAILY_EXPENSES = [
  120_000, 48_000, 82_000, 40_000, 85_000, 65_000, 90_000, 28_000, 220_000,
  65_000, 150_000, 89_000, 70_000, 185_000,
];

export const SAMPLE_DIRECTORIES: readonly SampleDirectory[] = [
  {
    id: "contoh-d01",
    name: "Keuangan November 2026",
    updatedAt: "2026-11-14",
    dataset: {
      fileName: "data-contoh-d01.csv",
      importedAt: "2026-11-14",
      openingBalance: D01_OPENING_BALANCE,
      transactions: D01_TRANSACTIONS,
      analytics: d01Analytics,
      dailyExpenses: D01_DAILY_EXPENSES.map((amount, i) => ({
        date: `2026-11-${String(i + 1).padStart(2, "0")}`,
        amount,
      })),
      // Lampiran D D-01 dan AC-02.8: Rp38.312 per hari selama 16 hari, Tersier.
      safeLimit: {
        dailyLimit: 38_312,
        remainingDays: 16,
        burdenedTier: "TERSIER",
      },
    },
  },
  {
    id: "contoh-kosong",
    name: "Rencana Semester Genap",
    updatedAt: "2026-11-20",
    dataset: null,
  },
];

export function findSampleDirectory(id: string): SampleDirectory | null {
  return SAMPLE_DIRECTORIES.find((d) => d.id === id) ?? null;
}

/** Urut dari yang terbaru diperbarui (PRD 5.2). */
export function listSampleDirectories(): SampleDirectory[] {
  return [...SAMPLE_DIRECTORIES].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
}

/** Direktori berisi data, urut dari impor terbaru (dropdown Ganti direktori). */
export function listSampleDirectoriesWithData(): SampleDirectory[] {
  return SAMPLE_DIRECTORIES.filter((d) => d.dataset !== null).sort((a, b) =>
    b.dataset!.importedAt.localeCompare(a.dataset!.importedAt),
  );
}

/** Direktori bawaan Dashboard: impor terbaru (PRD 5.3 langkah 1). */
export function latestImportedDirectory(): SampleDirectory | null {
  return listSampleDirectoriesWithData()[0] ?? null;
}
