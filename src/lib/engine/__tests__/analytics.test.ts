import { describe, expect, test } from "bun:test";

import { D01_OPENING_BALANCE, D01_TRANSACTIONS } from "@/lib/sample/d01";

import { ENGINE_FIXTURES } from "../__fixtures__/fixtures";
import { analyzeDataset } from "../analytics";
import { computeSafeLimit } from "../safe-limit";

describe("analyzeDataset & computeSafeLimit", () => {
  test("D-01 menghasilkan analitik lengkap dan SafeLimit sesuai Lampiran D", () => {
    const result = analyzeDataset({
      openingBalance: D01_OPENING_BALANCE,
      transactions: D01_TRANSACTIONS,
    });
    expect(result.healthStatus).toBe("HEALTHY");
    expect(result.isSaldoSekarat).toBe(false);
    expect(result.regressionStatus).toBe("DIPREDIKSI");
    expect(result.depletionDate).toBe("2026-11-19");

    const safe = computeSafeLimit({
      periodEnd: result.periodEnd,
      currentBalance: result.currentBalance,
      totalExpense: result.totalExpense,
      expensePrimer: result.expensePrimer,
      expenseSekunder: result.expenseSekunder,
      expenseTersier: result.expenseTersier,
    });
    expect(safe).toEqual({
      dailyLimit: 38_312,
      remainingDays: 16,
      burdenedTier: "TERSIER",
    });
  });

  test.each(ENGINE_FIXTURES.map((f) => [f.code, f] as const))(
    "fixture %s berjalan tanpa error",
    (_code, fixture) => {
      const r = analyzeDataset({
        openingBalance: fixture.openingBalance,
        transactions: fixture.transactions,
      });
      expect(r.totalIncome).toBe(fixture.expected.totalIncome);
      expect(r.totalExpense).toBe(fixture.expected.totalExpense);
      expect(r.currentBalance).toBe(fixture.expected.currentBalance);
    },
  );
});
