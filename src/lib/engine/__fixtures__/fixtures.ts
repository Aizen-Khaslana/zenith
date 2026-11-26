// Fixture uji engine (PRD Lampiran D, K-67, K-68, K-71). Data masukan berasal
// dari Data-Uji-Engine.md (tidak masuk Git), nilai harapan dari Lampiran D.
//
// WP-03 hanya memuat nilai harapan dasar (7.1 dan 7.3). Nilai status, alokasi,
// batas aman, dan regresi ditambahkan WP-05 dan WP-06. Nilai simulasi tidak
// dimuat karena spesifikasinya akan berubah (K-78).
//
// Komentar "LD" menandai nilai yang tertulis eksplisit pada Lampiran D atau
// AC terkait. Nilai lain diturunkan langsung dari data masukan dengan definisi
// Bagian 7.1 dan 7.3.
//
// Nama transaksi selain D-01 tidak tercantum pada data uji. Nama di sini hanya
// pengisi agar lolos skema dan tidak memengaruhi perhitungan.

import { addDays } from "@/lib/date/calendar";
import type { ExpenseTier, RunwayStatus } from "@/lib/domain/enums";
import { D01_OPENING_BALANCE, D01_TRANSACTIONS } from "@/lib/sample/d01";
import type { TransactionInput } from "@/lib/schemas/dataset";

/** Nilai harapan dasar. Nilai tampilan mengikuti pembulatan Bagian 7.8. */
export type BasicExpected = {
  totalIncome: number;
  totalExpense: number;
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
  /** S_now */
  currentBalance: number;
  /** N_hari */
  dayCount: number;
  activeDayCount: number;
  /** B dibulatkan setengah ke atas ke rupiah. */
  burnRateDisplay: number;
  runwayStatus: RunwayStatus;
  /** R dibulatkan setengah ke atas, satu desimal. 0 bila HABIS, null bila TIDAK_TERHINGGA. */
  runwayDaysDisplay: number | null;
};

export type EngineFixture = {
  code: string;
  description: string;
  /** Jam tetap: tanggal hari ini (Asia/Jakarta) saat fixture dijalankan. */
  today: string;
  openingBalance: number;
  transactions: readonly TransactionInput[];
  expected: BasicExpected;
};

const day = (n: number) => addDays("2026-11-01", n - 1);

const income = (n: number, amount: number): TransactionInput => ({
  date: day(n),
  label: "Pemasukan",
  amount,
  type: "PEMASUKAN",
  expense_tier: null,
});

const TIER_LABEL: Record<ExpenseTier, string> = {
  PRIMER: "Pengeluaran primer",
  SEKUNDER: "Pengeluaran sekunder",
  TERSIER: "Pengeluaran tersier",
};

const expense = (
  n: number,
  amount: number,
  tier: ExpenseTier,
): TransactionInput => ({
  date: day(n),
  label: TIER_LABEL[tier],
  amount,
  type: "PENGELUARAN",
  expense_tier: tier,
});

const D15_ROWS = (firstExpense: number): TransactionInput[] => [
  income(1, 1_000_000),
  expense(1, firstExpense, "PRIMER"),
  expense(2, 200_000, "PRIMER"),
  expense(3, 200_000, "PRIMER"),
  expense(4, 200_000, "PRIMER"),
];

export const ENGINE_FIXTURES: readonly EngineFixture[] = [
  {
    code: "D-01",
    description: "Normal, S_0 = 200.000",
    today: "2026-11-14",
    openingBalance: D01_OPENING_BALANCE,
    transactions: D01_TRANSACTIONS,
    expected: {
      totalIncome: 1_750_000, // LD
      totalExpense: 1_337_000, // LD
      expensePrimer: 463_000, // LD
      expenseSekunder: 215_000, // LD
      expenseTersier: 659_000, // LD
      currentBalance: 613_000, // LD
      dayCount: 14, // LD (AC-01.2)
      activeDayCount: 14,
      burnRateDisplay: 95_500, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 6.4, // LD
    },
  },
  {
    code: "D-02",
    description: "Defisit dan saldo negatif",
    today: "2026-11-07",
    openingBalance: 0,
    transactions: [
      income(1, 1_000_000),
      expense(1, 150_000, "PRIMER"),
      expense(2, 200_000, "PRIMER"),
      expense(3, 180_000, "TERSIER"),
      expense(4, 220_000, "PRIMER"),
      expense(5, 190_000, "SEKUNDER"),
      expense(6, 160_000, "TERSIER"),
      expense(7, 200_000, "PRIMER"),
    ],
    expected: {
      totalIncome: 1_000_000,
      totalExpense: 1_300_000,
      expensePrimer: 770_000,
      expenseSekunder: 190_000,
      expenseTersier: 340_000,
      currentBalance: -300_000, // LD
      dayCount: 7,
      activeDayCount: 7,
      burnRateDisplay: 185_714, // LD
      runwayStatus: "HABIS", // LD
      runwayDaysDisplay: 0,
    },
  },
  {
    code: "D-03",
    description: "Tanpa pemasukan, S_0 = 500.000",
    today: "2026-11-05",
    openingBalance: 500_000,
    transactions: [
      expense(1, 40_000, "PRIMER"),
      expense(2, 60_000, "PRIMER"),
      expense(3, 50_000, "TERSIER"),
      expense(4, 70_000, "PRIMER"),
      expense(5, 80_000, "SEKUNDER"),
    ],
    expected: {
      totalIncome: 0, // LD
      totalExpense: 300_000,
      expensePrimer: 170_000,
      expenseSekunder: 80_000,
      expenseTersier: 50_000,
      currentBalance: 200_000, // LD
      dayCount: 5,
      activeDayCount: 5,
      burnRateDisplay: 60_000, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 3.3, // LD
    },
  },
  {
    code: "D-04",
    description: "Tanpa pengeluaran",
    today: "2026-11-04",
    openingBalance: 0,
    transactions: [
      income(1, 500_000),
      income(2, 300_000),
      income(3, 400_000),
      income(4, 300_000),
    ],
    expected: {
      totalIncome: 1_500_000,
      totalExpense: 0,
      expensePrimer: 0,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 1_500_000,
      dayCount: 4,
      activeDayCount: 0,
      burnRateDisplay: 0, // LD
      runwayStatus: "TIDAK_TERHINGGA", // LD
      runwayDaysDisplay: null,
    },
  },
  {
    code: "D-05",
    description: "Dua hari unik, S_0 = 0",
    today: "2026-11-02",
    openingBalance: 0,
    transactions: [
      income(1, 500_000),
      expense(1, 30_000, "PRIMER"),
      expense(2, 25_000, "PRIMER"),
      expense(2, 50_000, "TERSIER"),
    ],
    expected: {
      totalIncome: 500_000, // LD (catatan D-05)
      totalExpense: 105_000, // LD (catatan D-05)
      expensePrimer: 55_000,
      expenseSekunder: 0,
      expenseTersier: 50_000,
      currentBalance: 395_000, // LD
      dayCount: 2, // LD (catatan D-05)
      activeDayCount: 2, // LD
      burnRateDisplay: 52_500, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 7.5, // LD
    },
  },
  {
    code: "D-06",
    description: "Satu hari saja",
    today: "2026-11-10",
    openingBalance: 0,
    transactions: [
      income(10, 300_000),
      expense(10, 20_000, "PRIMER"),
      expense(10, 30_000, "PRIMER"),
    ],
    expected: {
      totalIncome: 300_000,
      totalExpense: 50_000,
      expensePrimer: 50_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 250_000,
      dayCount: 1, // LD
      activeDayCount: 1,
      burnRateDisplay: 50_000, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 5, // LD (5,0)
    },
  },
  {
    code: "D-07",
    description: "Batas ambang",
    today: "2026-11-03",
    openingBalance: 0,
    transactions: [
      income(1, 300_000),
      expense(1, 100_000, "PRIMER"),
      expense(2, 100_000, "PRIMER"),
      expense(3, 100_000, "PRIMER"),
    ],
    expected: {
      totalIncome: 300_000,
      totalExpense: 300_000,
      expensePrimer: 300_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 0, // LD
      dayCount: 3,
      activeDayCount: 3,
      burnRateDisplay: 100_000,
      runwayStatus: "HABIS", // LD
      runwayDaysDisplay: 0,
    },
  },
  {
    code: "D-08",
    description: "Hari tanpa transaksi",
    today: "2026-11-08",
    openingBalance: 0,
    transactions: [
      income(1, 1_000_000),
      expense(1, 20_000, "PRIMER"),
      expense(2, 25_000, "PRIMER"),
      expense(5, 40_000, "PRIMER"),
      expense(8, 100_000, "TERSIER"),
    ],
    expected: {
      totalIncome: 1_000_000,
      totalExpense: 185_000,
      expensePrimer: 85_000,
      expenseSekunder: 0,
      expenseTersier: 100_000,
      currentBalance: 815_000,
      dayCount: 8, // LD
      activeDayCount: 4, // LD
      burnRateDisplay: 23_125, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 35.2, // LD
    },
  },
  {
    code: "D-09",
    description: "Akhir bulan (D-01 digeser 16 hari)",
    // Catatan jam Lampiran D: pada atau setelah 2026-11-30.
    today: "2026-11-30",
    openingBalance: D01_OPENING_BALANCE,
    transactions: D01_TRANSACTIONS.map((row) => ({
      ...row,
      date: addDays(row.date, 16),
    })),
    // LD: sama dengan D-01.
    expected: {
      totalIncome: 1_750_000,
      totalExpense: 1_337_000,
      expensePrimer: 463_000,
      expenseSekunder: 215_000,
      expenseTersier: 659_000,
      currentBalance: 613_000,
      dayCount: 14,
      activeDayCount: 14,
      burnRateDisplay: 95_500,
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 6.4,
    },
  },
  {
    code: "D-13",
    description: "Pengeluaran sekali bayar, S_0 = 300.000",
    today: "2026-11-14",
    openingBalance: 300_000,
    transactions: [
      income(1, 1_500_000),
      expense(1, 700_000, "PRIMER"),
      ...Array.from({ length: 13 }, (_, i) => expense(i + 2, 30_000, "PRIMER")),
    ],
    expected: {
      totalIncome: 1_500_000,
      totalExpense: 1_090_000,
      expensePrimer: 1_090_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 710_000, // LD
      dayCount: 14,
      activeDayCount: 14,
      burnRateDisplay: 77_857, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 9.1, // LD
    },
  },
  {
    code: "D-15",
    description: "Batas tepat 20%",
    today: "2026-11-04",
    openingBalance: 0,
    transactions: D15_ROWS(200_000),
    expected: {
      totalIncome: 1_000_000, // LD
      totalExpense: 800_000,
      expensePrimer: 800_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 200_000, // LD
      dayCount: 4,
      activeDayCount: 4,
      burnRateDisplay: 200_000, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 1, // LD (1,0)
    },
  },
  {
    code: "D-15b",
    description:
      "Varian (b) D-15: pengeluaran tanggal 1 ditambah 1 rupiah (K-68)",
    today: "2026-11-04",
    openingBalance: 0,
    transactions: D15_ROWS(200_001),
    expected: {
      totalIncome: 1_000_000,
      totalExpense: 800_001,
      expensePrimer: 800_001,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 199_999,
      dayCount: 4,
      activeDayCount: 4,
      burnRateDisplay: 200_000, // 200.000,25
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 1, // 0,99999
    },
  },
  {
    code: "D-16",
    description: "RAWAN dengan kapasitas tersier (K-67)",
    today: "2026-11-05",
    openingBalance: 0,
    transactions: [
      income(1, 1_000_000),
      ...[1, 2, 3, 4, 5].flatMap((n) => [
        expense(n, 80_000, "PRIMER"),
        expense(n, 40_000, "SEKUNDER"),
        expense(n, 50_000, "TERSIER"),
      ]),
    ],
    expected: {
      totalIncome: 1_000_000, // LD
      totalExpense: 850_000,
      expensePrimer: 400_000, // LD
      expenseSekunder: 200_000, // LD
      expenseTersier: 250_000, // LD
      currentBalance: 150_000, // LD
      dayCount: 5,
      activeDayCount: 5,
      burnRateDisplay: 170_000, // LD
      runwayStatus: "NORMAL",
      runwayDaysDisplay: 0.9, // LD
    },
  },
];

export function fixture(code: string): EngineFixture {
  const found = ENGINE_FIXTURES.find((f) => f.code === code);
  if (!found) throw new Error(`Fixture tidak ditemukan: ${code}`);
  return found;
}
