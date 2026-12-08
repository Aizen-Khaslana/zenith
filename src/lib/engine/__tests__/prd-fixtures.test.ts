import { describe, expect, test } from "bun:test";

import type { HealthStatus, RegressionStatus } from "@/lib/domain/enums";

import { fixture } from "../__fixtures__/fixtures";
import { analyzeDataset } from "../analytics";
import { roundNcfPercent } from "../rounding";
import { computeSafeLimit } from "../safe-limit";

// Nilai harapan PRD Lampiran D untuk status (7.2), regresi (7.4), dan batas
// aman (7.6). Status mengikuti docs/KEPUTUSAN.md K1: Saldo Sekarat adalah
// indikator terpisah dan tidak mengubah status utama.
type Expected = {
  status: HealthStatus;
  ncfPercent: number | null;
  sekarat: boolean;
  regression: RegressionStatus;
  depletionDate: string | null;
  remainingDays: number;
  dailyLimit: number | null;
};

const EXPECTED: Record<string, Expected> = {
  "D-01": {
    status: "HEALTHY",
    ncfPercent: 23.6,
    sekarat: false,
    regression: "DIPREDIKSI",
    depletionDate: "2026-11-19",
    remainingDays: 16,
    dailyLimit: 38_312,
  },
  "D-02": {
    status: "CRITICAL",
    ncfPercent: -30,
    sekarat: true,
    regression: "SUDAH_HABIS",
    depletionDate: null,
    remainingDays: 23,
    dailyLimit: null,
  },
  "D-03": {
    status: "CRITICAL",
    ncfPercent: null,
    sekarat: false,
    regression: "DIPREDIKSI",
    depletionDate: "2026-11-08",
    remainingDays: 25,
    dailyLimit: 8_000,
  },
  "D-04": {
    status: "HEALTHY",
    ncfPercent: 100,
    sekarat: false,
    regression: "DATA_TIDAK_CUKUP",
    depletionDate: null,
    remainingDays: 26,
    dailyLimit: 57_692,
  },
  "D-07": {
    status: "CAUTION",
    ncfPercent: 0,
    sekarat: true,
    regression: "SUDAH_HABIS",
    depletionDate: null,
    remainingDays: 27,
    dailyLimit: null,
  },
  "D-08": {
    status: "HEALTHY",
    ncfPercent: 81.5,
    sekarat: false,
    regression: "DIPREDIKSI",
    depletionDate: "2026-11-19",
    remainingDays: 22,
    dailyLimit: 37_045,
  },
  "D-09": {
    status: "HEALTHY",
    ncfPercent: 23.6,
    sekarat: false,
    regression: "DIPREDIKSI",
    depletionDate: "2026-12-05",
    remainingDays: 31,
    dailyLimit: 19_774,
  },
  "D-13": {
    status: "HEALTHY",
    ncfPercent: 27.3,
    sekarat: false,
    regression: "ESTIMASI_RATA_RATA",
    depletionDate: "2026-11-24",
    remainingDays: 16,
    dailyLimit: 44_375,
  },
  "D-15": {
    status: "HEALTHY",
    ncfPercent: 20,
    sekarat: true,
    regression: "ESTIMASI_RATA_RATA",
    depletionDate: "2026-11-05",
    remainingDays: 26,
    dailyLimit: 7_692,
  },
  "D-15b": {
    status: "CAUTION",
    ncfPercent: 19.9,
    sekarat: true,
    regression: "ESTIMASI_RATA_RATA",
    depletionDate: "2026-11-05",
    remainingDays: 26,
    dailyLimit: 7_692,
  },
  "D-16": {
    status: "CAUTION",
    ncfPercent: 15,
    sekarat: true,
    regression: "ESTIMASI_RATA_RATA",
    depletionDate: "2026-11-06",
    remainingDays: 25,
    dailyLimit: 6_000,
  },
};

describe("fixture PRD Lampiran D (status, regresi, batas aman)", () => {
  test.each(Object.entries(EXPECTED))("%s", (code, expected) => {
    const f = fixture(code);
    const a = analyzeDataset({
      openingBalance: f.openingBalance,
      transactions: f.transactions,
    });
    const safe = computeSafeLimit({
      periodEnd: a.periodEnd,
      currentBalance: a.currentBalance,
      totalExpense: a.totalExpense,
      expensePrimer: a.expensePrimer,
      expenseSekunder: a.expenseSekunder,
      expenseTersier: a.expenseTersier,
    });
    expect({
      status: a.healthStatus,
      ncfPercent: roundNcfPercent(a),
      sekarat: a.isSaldoSekarat,
      regression: a.regressionStatus,
      depletionDate: a.depletionDate,
      remainingDays: safe.remainingDays,
      dailyLimit: safe.dailyLimit,
    }).toEqual(expected);
  });
});
