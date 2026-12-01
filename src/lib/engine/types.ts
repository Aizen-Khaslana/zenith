// Tipe masukan dan keluaran engine (PRD Bagian 7). Kecocokan dengan kolom
// Drizzle diperiksa di src/server/db/__tests__/engine-types.test.ts, sehingga
// berkas ini tidak mengimpor Drizzle. Tipe simulasi mengikuti PRD 1.11 (K-79).

import type {
  ExpenseTier,
  HealthStatus,
  IncomeSource,
  RegressionStatus,
  RunwayStatus,
  SimulationVerdict,
  TransactionType,
} from "@/lib/domain/enums";

/** Satu transaksi. Nama kolom sama dengan payload Bagian 6.1. */
export type EngineTransaction = {
  /** YYYY-MM-DD */
  date: string;
  /** Rupiah, bilangan bulat lebih dari 0. */
  amount: number;
  type: TransactionType;
  /** null untuk PEMASUKAN, terisi untuk PENGELUARAN. */
  expense_tier: ExpenseTier | null;
  /** Opsional untuk PEMASUKAN ('INTERNAL' | 'EKSTERNAL'), null untuk PENGELUARAN. */
  income_source?: IncomeSource | null;
};

export type EngineInput = {
  /** S_0, rupiah bilangan bulat. */
  openingBalance: number;
  /** Paling sedikit satu baris (F-05). */
  transactions: readonly EngineTransaction[];
};

/**
 * Seluruh kolom batch_analytics kecuali batch_id. Besaran riil disimpan
 * tanpa pembulatan (PRD 7.8).
 */
export type BatchAnalytics = {
  /** I_total */
  totalIncome: number;
  /** E */
  totalExpense: number;
  expensePrimer: number;
  expenseSekunder: number;
  expenseTersier: number;
  /** S_now, dapat negatif. */
  currentBalance: number;
  /** (I_total - E) / I_total. null bila I_total = 0. */
  ncfRatio: number | null;
  healthStatus: HealthStatus;
  /** ρ per jenis. null bila E = 0. */
  ratioPrimer: number | null;
  ratioSekunder: number | null;
  ratioTersier: number | null;
  /** B = E / N_hari. */
  burnRate: number;
  runwayStatus: RunwayStatus;
  /** R. 0 bila HABIS, null bila TIDAK_TERHINGGA. */
  runwayDays: number | null;
  regressionStatus: RegressionStatus;
  /** m dan c. null bila DATA_TIDAK_CUKUP. */
  slopeM: number | null;
  interceptC: number | null;
  /** YYYY-MM-DD, terisi bila DIPREDIKSI atau ESTIMASI_RATA_RATA. */
  depletionDate: string | null;
  /** True bila S_now masuk range Saldo Sekarat. */
  isSaldoSekarat: boolean;
  /** Penjelasan pemicu Saldo Sekarat, null bila aman. */
  sekaratReason: string | null;
};

/** Kolom import_batches yang dihitung dari transaksi (6.1 ketentuan 2). */
export type BatchDerived = {
  rowCount: number;
  /** D_min */
  periodStart: string;
  /** D_max */
  periodEnd: string;
  /** N_hari */
  dayCount: number;
  /** Jumlah tanggal unik yang memiliki PENGELUARAN (F-07, K-04). */
  activeDayCount: number;
};

/** Hasil lengkap engine untuk disimpan pada impor atau hitung ulang. */
export type EngineResult = BatchAnalytics & BatchDerived;

/**
 * Batas aman dan kategori terbebani (PRD 7.6). Dihitung saat dibaca, tidak
 * disimpan. Engine-nya dibuat WP-05; sampai saat itu diisi data contoh.
 */
export type SafeLimit = {
  /** B_safe dibulatkan ke bawah. null bila S_now ≤ 0. */
  dailyLimit: number | null;
  /** H_sisa */
  remainingDays: number;
  /** Jenis dengan ρ tertinggi. null bila E = 0. */
  burdenedTier: ExpenseTier | null;
};

/** Pecahan bilangan bulat; dibulatkan hanya pada tampilan (PRD 7.7). */
export type Fraction = { numerator: number; denominator: number };

/** Masukan simulator (PRD 7.7). P = targetAmount, T = targetDays. */
export type SimulationEngineInput = Pick<
  BatchAnalytics,
  | "totalIncome"
  | "totalExpense"
  | "expenseTersier"
  | "currentBalance"
  | "healthStatus"
> &
  Pick<BatchDerived, "dayCount"> & {
    targetAmount: number;
    targetDays: number;
  };

/** Besaran untuk satu persentase pemangkasan c (0 atau MAX_CUT_PERCENT). */
export type SimulationPattern = {
  /** g(c) = G(c) / (100 × N_hari). Dapat nol atau negatif. */
  dailySaving: Fraction;
  /** null bila G(c) ≤ 0. */
  estimatedDays: number | null;
  /** null bila hasilnya 0. */
  reducedTarget: number | null;
  /** Rupiah per hari, dibulatkan ke atas, tidak negatif. */
  extraIncomePerDay: number;
};

/** Hasil simulator (PRD 7.7). Dihitung saat dibaca, tidak disimpan. */
export type SimulationResult = {
  verdict: SimulationVerdict;
  need: number;
  /** Status RAWAN atau KRITIS. */
  caution: boolean;
  /** Perkiraan hari pola saat ini: 0 bila need = 0, null bila G(0) ≤ 0. */
  estimatedDays: number | null;
  /** S_now - P, hanya bila need = 0. */
  remainingAfterPurchase: number | null;
  /** ceil(need / T). null bila need = 0. */
  dailyNeed: number | null;
  /** Hanya PERLU_HEMAT. */
  cut: { percent: number; perDay: Fraction } | null;
  /** Pola saat ini (c = 0). null bila need = 0. */
  current: SimulationPattern | null;
  /** Hemat maksimal (c = MAX_CUT_PERCENT). null bila need = 0. */
  maxCut: SimulationPattern | null;
};
