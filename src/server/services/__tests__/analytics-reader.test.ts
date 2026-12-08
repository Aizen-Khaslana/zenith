import { describe, expect, test } from "bun:test";

import { ENGINE_VERSION } from "@/lib/config/constants";
import { fixture } from "@/lib/engine/__fixtures__/fixtures";

import {
  type AnalyticsRow,
  type BatchRow,
  type TransactionRow,
  resolveAnalytics,
} from "../analytics-reader";

// Hitung ulang saat dibaca (PRD 7.9): fungsi murni, tanpa database.
const f = fixture("D-15");
const rows = f.transactions.map(
  (t, i) =>
    ({
      id: `t${i}`,
      batchId: "b1",
      rowNumber: i + 1,
      trxDate: t.date,
      label: `Baris ${i + 1}`,
      amount: t.amount,
      type: t.type,
      expenseTier: t.expense_tier ?? null,
      incomeSource: t.income_source ?? null,
    }) as TransactionRow,
);
const batch = (engineVersion: string) =>
  ({ id: "b1", openingBalance: f.openingBalance, engineVersion }) as BatchRow;
const stored = {
  batchId: "b1",
  healthStatus: "CRITICAL",
  isSaldoSekarat: true,
} as AnalyticsRow;

describe("resolveAnalytics", () => {
  test("versi sama: memakai baris tersimpan apa adanya", () => {
    expect(resolveAnalytics(batch(ENGINE_VERSION), stored, rows)).toBe(stored);
  });

  test("versi berbeda: dihitung ulang dengan engine saat ini", () => {
    const r = resolveAnalytics(batch("1.0.0"), stored, rows);
    expect(r?.healthStatus).toBe("HEALTHY");
    expect(r?.isSaldoSekarat).toBe(true);
    expect(r?.regressionStatus).toBe("ESTIMASI_RATA_RATA");
  });

  test("tanpa transaksi: kembali ke baris tersimpan", () => {
    expect(resolveAnalytics(batch("1.0.0"), stored, [])).toBe(stored);
  });
});
