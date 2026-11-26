import { describe, expect, test } from "bun:test";

import { addDays } from "@/lib/date/calendar";
import { D01_OPENING_BALANCE, D01_TRANSACTIONS } from "@/lib/sample/d01";
import { createDatasetPayloadSchema } from "@/lib/schemas/dataset";

import { ENGINE_FIXTURES, fixture } from "../__fixtures__/fixtures";

// Fixture engine WP-03 (PRD Lampiran D, K-67, K-68, K-71). Tes ini memeriksa
// fixture itu sendiri. Nilai hasil engine diperiksa pada T5.

const EXPECTED_CODES = [
  "D-01",
  "D-02",
  "D-03",
  "D-04",
  "D-05",
  "D-06",
  "D-07",
  "D-08",
  "D-09",
  "D-13",
  "D-15",
  "D-15b",
  "D-16",
];

describe("daftar fixture", () => {
  test("memuat D-01 sampai D-09, D-13, D-15, D-15(b), dan D-16", () => {
    expect(ENGINE_FIXTURES.map((f) => f.code)).toEqual(EXPECTED_CODES);
  });

  test("fixture() melempar galat untuk kode yang tidak ada", () => {
    expect(() => fixture("D-99")).toThrow();
  });
});

describe("D-01 memakai data contoh", () => {
  test("28 baris dengan S_0 200.000", () => {
    const d01 = fixture("D-01");
    expect(d01.openingBalance).toBe(200_000);
    expect(d01.openingBalance).toBe(D01_OPENING_BALANCE);
    expect(d01.transactions).toHaveLength(28);
    expect(d01.transactions).toEqual(D01_TRANSACTIONS);
  });
});

describe.each(ENGINE_FIXTURES.map((f) => [f.code, f] as const))(
  "%s",
  (_code, f) => {
    test("lolos skema Zod dengan jam tetap miliknya", () => {
      const schema = createDatasetPayloadSchema({ today: f.today });
      const result = schema.safeParse({
        file_name: `${f.code}.csv`,
        file_type: "CSV",
        opening_balance: f.openingBalance,
        transactions: f.transactions,
      });
      expect(result.error?.issues).toBeUndefined();
    });

    test("seluruh tanggal pada November atau Desember 2026", () => {
      for (const row of f.transactions) {
        expect(row.date >= "2026-11-01" && row.date <= "2026-12-31").toBe(true);
      }
    });

    test("nilai harapan konsisten satu sama lain (PRD 7.1, 7.3)", () => {
      const e = f.expected;
      expect(e.totalExpense).toBe(
        e.expensePrimer + e.expenseSekunder + e.expenseTersier,
      );
      expect(e.currentBalance).toBe(
        f.openingBalance + e.totalIncome - e.totalExpense,
      );
      expect(e.activeDayCount).toBeLessThanOrEqual(e.dayCount);
      if (e.currentBalance <= 0) {
        expect(e.runwayStatus).toBe("HABIS");
        expect(e.runwayDaysDisplay).toBe(0);
      } else if (e.totalExpense === 0) {
        expect(e.runwayStatus).toBe("TIDAK_TERHINGGA");
        expect(e.runwayDaysDisplay).toBeNull();
        expect(e.burnRateDisplay).toBe(0);
      } else {
        expect(e.runwayStatus).toBe("NORMAL");
        expect(e.runwayDaysDisplay).toBeGreaterThan(0);
      }
    });
  },
);

describe("aturan khusus fixture", () => {
  test("D-09 adalah D-01 digeser 16 hari dan berjam tetap mulai 2026-11-30", () => {
    const d09 = fixture("D-09");
    expect(d09.openingBalance).toBe(D01_OPENING_BALANCE);
    expect(d09.transactions).toEqual(
      D01_TRANSACTIONS.map((row) => ({ ...row, date: addDays(row.date, 16) })),
    );
    expect(d09.today >= "2026-11-30").toBe(true);
  });

  test("K-67: D-16 setiap tanggal 1 sampai 5 memuat Primer 80.000, Sekunder 40.000, Tersier 50.000", () => {
    const d16 = fixture("D-16");
    for (let day = 1; day <= 5; day++) {
      const date = `2026-11-0${day}`;
      const expenses = d16.transactions
        .filter((r) => r.date === date && r.type === "PENGELUARAN")
        .map((r) => [r.expense_tier, r.amount]);
      expect(expenses).toEqual([
        ["PRIMER", 80_000],
        ["SEKUNDER", 40_000],
        ["TERSIER", 50_000],
      ]);
    }
    const incomes = d16.transactions.filter((r) => r.type === "PEMASUKAN");
    expect(incomes.map((r) => [r.date, r.amount])).toEqual([
      ["2026-11-01", 1_000_000],
    ]);
  });

  test("K-68: D-15(b) hanya berbeda pada pengeluaran tanggal 1 yang ditambah 1 rupiah", () => {
    const base = fixture("D-15");
    const variant = fixture("D-15b");
    expect(variant.openingBalance).toBe(base.openingBalance);
    expect(variant.transactions).toHaveLength(base.transactions.length);
    const differences = base.transactions.flatMap((row, i) => {
      const other = variant.transactions[i]!;
      return other.amount === row.amount ? [] : [[row, other]];
    });
    expect(differences).toHaveLength(1);
    const [before, after] = differences[0]!;
    expect(before?.date).toBe("2026-11-01");
    expect(before?.type).toBe("PENGELUARAN");
    expect(after?.amount).toBe((before?.amount ?? 0) + 1);
  });
});
