import { describe, expect, test } from "bun:test";

import { ENGINE_FIXTURES, fixture } from "../__fixtures__/fixtures";
import { computeBasics } from "../basics";
import { roundBurnRate, roundRunwayDays } from "../rounding";
import type { EngineInput } from "../types";

// PRD 7.1 dan 7.3 terhadap fixture Lampiran D (WP-03 T5).

const inputOf = (code: string): EngineInput => {
  const f = fixture(code);
  return { openingBalance: f.openingBalance, transactions: f.transactions };
};

describe.each(ENGINE_FIXTURES.map((f) => [f.code, f] as const))(
  "%s",
  (_code, f) => {
    const result = computeBasics({
      openingBalance: f.openingBalance,
      transactions: f.transactions,
    });
    const e = f.expected;

    test("total per jenis dan saldo saat ini", () => {
      expect({
        totalIncome: result.totalIncome,
        totalExpense: result.totalExpense,
        expensePrimer: result.expensePrimer,
        expenseSekunder: result.expenseSekunder,
        expenseTersier: result.expenseTersier,
        currentBalance: result.currentBalance,
      }).toEqual({
        totalIncome: e.totalIncome,
        totalExpense: e.totalExpense,
        expensePrimer: e.expensePrimer,
        expenseSekunder: e.expenseSekunder,
        expenseTersier: e.expenseTersier,
        currentBalance: e.currentBalance,
      });
    });

    test("N_hari dan active_day_count", () => {
      expect(result.dayCount).toBe(e.dayCount);
      expect(result.activeDayCount).toBe(e.activeDayCount);
    });

    test("burn rate: nilai mentah E / N_hari, tampilan sesuai fixture", () => {
      expect(result.burnRate).toBe(e.totalExpense / e.dayCount);
      expect(roundBurnRate(result)).toBe(e.burnRateDisplay);
    });

    test("runway_status dan runway", () => {
      expect(result.runwayStatus).toBe(e.runwayStatus);
      expect(roundRunwayDays(result)).toBe(e.runwayDaysDisplay);
    });
  },
);

describe("nilai mentah tidak dibulatkan (PRD 7.8)", () => {
  test("D-01: B 95.500 dan R 6,4188...", () => {
    const r = computeBasics(inputOf("D-01"));
    expect(r.burnRate).toBe(95_500);
    expect(r.runwayDays).toBeCloseTo(613_000 / 95_500, 12);
  });

  test("D-02: B 185.714,2857... dan R 0 karena HABIS", () => {
    const r = computeBasics(inputOf("D-02"));
    expect(r.burnRate).toBeCloseTo(1_300_000 / 7, 9);
    expect(Number.isInteger(r.burnRate)).toBe(false);
    expect(r.runwayDays).toBe(0);
  });

  test("D-04: B 0 dan R null karena TIDAK_TERHINGGA", () => {
    const r = computeBasics(inputOf("D-04"));
    expect(r.burnRate).toBe(0);
    expect(r.runwayDays).toBeNull();
  });

  test("D-13: R 9,1192... tidak dibulatkan", () => {
    const r = computeBasics(inputOf("D-13"));
    expect(r.runwayDays).toBeCloseTo(710_000 / (1_090_000 / 14), 9);
    expect(r.runwayDays).not.toBe(9.1);
  });

  test("D-07: S_now tepat 0 menghasilkan HABIS dengan R 0 dan B tetap dihitung", () => {
    const r = computeBasics(inputOf("D-07"));
    expect(r.runwayStatus).toBe("HABIS");
    expect(r.runwayDays).toBe(0);
    expect(r.burnRate).toBe(100_000);
  });
});

describe("kolom turunan import_batches", () => {
  test("D-01: periode, jumlah baris, N_hari", () => {
    const r = computeBasics(inputOf("D-01"));
    expect({
      rowCount: r.rowCount,
      periodStart: r.periodStart,
      periodEnd: r.periodEnd,
      dayCount: r.dayCount,
    }).toEqual({
      rowCount: 28,
      periodStart: "2026-11-01",
      periodEnd: "2026-11-14",
      dayCount: 14,
    });
  });

  test("D-09: periode melintasi akhir bulan", () => {
    const r = computeBasics(inputOf("D-09"));
    expect([r.periodStart, r.periodEnd, r.dayCount]).toEqual([
      "2026-11-17",
      "2026-11-30",
      14,
    ]);
  });

  test("D-08: hari tanpa transaksi tetap terhitung pada N_hari", () => {
    const r = computeBasics(inputOf("D-08"));
    expect(r.dayCount).toBe(8);
    expect(r.activeDayCount).toBe(4);
  });

  test("D-04: hari pemasukan saja tidak dihitung sebagai hari aktif", () => {
    expect(computeBasics(inputOf("D-04")).activeDayCount).toBe(0);
  });
});

describe("sifat fungsi murni", () => {
  test("urutan baris tidak memengaruhi hasil", () => {
    const input = inputOf("D-01");
    const reversed = {
      ...input,
      transactions: [...input.transactions].reverse(),
    };
    expect(computeBasics(reversed)).toEqual(computeBasics(input));
  });

  test("masukan tidak diubah", () => {
    const input = inputOf("D-08");
    const snapshot = structuredClone(input);
    computeBasics(input);
    expect(input).toEqual(snapshot);
  });

  test("tanpa transaksi ditolak", () => {
    expect(() =>
      computeBasics({ openingBalance: 0, transactions: [] }),
    ).toThrow(RangeError);
  });
});
