import { describe, expect, test } from "bun:test";

import { fixture } from "../__fixtures__/fixtures";
import { SIMULATOR_FIXTURES } from "../__fixtures__/simulator-fixtures";
import { computeBasics } from "../basics";
import { roundFractionHalfUp } from "../rounding";
import { simulate } from "../simulator";
import type { SimulationEngineInput, SimulationResult } from "../types";

// PRD 7.7 terhadap Lampiran D S-01 sampai S-09 dan AC-04.1 sampai AC-04.5.

function inputOf(code: string): SimulationEngineInput {
  const s = SIMULATOR_FIXTURES.find((f) => f.code === code)!;
  const base = fixture(s.base);
  const basics = computeBasics({
    openingBalance: base.openingBalance,
    transactions: base.transactions,
  });
  return {
    totalIncome: basics.totalIncome,
    totalExpense: basics.totalExpense,
    expenseTersier: basics.expenseTersier,
    currentBalance: basics.currentBalance,
    dayCount: basics.dayCount,
    healthStatus: s.healthStatus,
    targetAmount: s.targetAmount,
    targetDays: s.targetDays,
  };
}

const run = (code: string) => simulate(inputOf(code));
const saving = (r: SimulationResult, which: "current" | "maxCut") =>
  roundFractionHalfUp(r[which]!.dailySaving, 0);

describe("S-01: target tidak lebih dari sisa kas", () => {
  const r = run("S-01");
  test("REALISTIS, need 0, perkiraan 0 hari, sisa kas 113.000", () => {
    expect(r.verdict).toBe("REALISTIS");
    expect(r.need).toBe(0);
    expect(r.estimatedDays).toBe(0);
    expect(r.remainingAfterPurchase).toBe(113_000);
  });
  test("besaran strategi tidak dihitung", () => {
    expect(r.dailyNeed).toBeNull();
    expect(r.cut).toBeNull();
    expect(r.current).toBeNull();
    expect(r.maxCut).toBeNull();
  });
});

describe("S-02 (AC-04.1)", () => {
  const r = run("S-02");
  test("REALISTIS dengan pola saat ini", () => {
    expect(r.verdict).toBe("REALISTIS");
    expect(r.need).toBe(1_387_000);
    expect(r.dailyNeed).toBe(23_117);
    expect(saving(r, "current")).toBe(29_500);
    expect(saving(r, "maxCut")).toBe(53_036);
    expect(r.estimatedDays).toBe(48);
    expect(r.current?.estimatedDays).toBe(48);
    expect(r.remainingAfterPurchase).toBeNull();
    expect(r.cut).toBeNull();
  });
});

describe("S-03 (AC-04.2)", () => {
  const r = run("S-03");
  test("PERLU_HEMAT dengan pemangkasan 22% (10.356 per hari)", () => {
    expect(r.verdict).toBe("PERLU_HEMAT");
    expect(r.need).toBe(2_387_000);
    expect(r.dailyNeed).toBe(39_784);
    expect(r.cut?.percent).toBe(22);
    expect(roundFractionHalfUp(r.cut!.perDay, 0)).toBe(10_356);
  });
  test("perkiraan, target diturunkan, dan tambahan pemasukan", () => {
    expect([r.current?.estimatedDays, r.maxCut?.estimatedDays]).toEqual([
      81, 46,
    ]);
    expect([r.current?.reducedTarget, r.maxCut?.reducedTarget]).toEqual([
      2_383_000, 3_795_142,
    ]);
    expect([r.current?.extraIncomePerDay, r.maxCut?.extraIncomePerDay]).toEqual(
      [10_284, 0],
    );
  });
});

describe("S-04 (AC-04.3)", () => {
  const r = run("S-04");
  test("TIDAK_REALISTIS dengan seluruh strategi", () => {
    expect(r.verdict).toBe("TIDAK_REALISTIS");
    expect(r.need).toBe(11_387_000);
    expect(r.dailyNeed).toBe(189_784);
    expect(r.cut).toBeNull();
    expect(saving(r, "current")).toBe(29_500);
    expect(saving(r, "maxCut")).toBe(53_036);
    expect([r.current?.estimatedDays, r.maxCut?.estimatedDays]).toEqual([
      386, 215,
    ]);
    expect([r.current?.reducedTarget, r.maxCut?.reducedTarget]).toEqual([
      2_383_000, 3_795_142,
    ]);
    expect([r.current?.extraIncomePerDay, r.maxCut?.extraIncomePerDay]).toEqual(
      [160_284, 136_748],
    );
  });
});

describe("S-05 dan S-06: batas tepat pemangkasan", () => {
  test("S-05: PERLU_HEMAT dengan pemangkasan 50%", () => {
    const r = run("S-05");
    expect(r.verdict).toBe("PERLU_HEMAT");
    expect(r.cut?.percent).toBe(50);
  });
  test("S-06: TIDAK_REALISTIS", () => {
    expect(run("S-06").verdict).toBe("TIDAK_REALISTIS");
  });
});

describe("S-07 (AC-04.5): saldo negatif", () => {
  const r = run("S-07");
  test("TIDAK_REALISTIS, perkiraan dan target diturunkan tidak tersedia", () => {
    expect(r.verdict).toBe("TIDAK_REALISTIS");
    expect(r.dailyNeed).toBe(16_667);
    expect(r.current?.estimatedDays).toBeNull();
    expect(r.maxCut?.estimatedDays).toBeNull();
    expect(r.current?.reducedTarget).toBeNull();
    expect(r.maxCut?.reducedTarget).toBeNull();
  });
  test("tambahan 59.524 (35.239) dan caution", () => {
    expect([r.current?.extraIncomePerDay, r.maxCut?.extraIncomePerDay]).toEqual(
      [59_524, 35_239],
    );
    expect(r.caution).toBe(true);
  });
  test("sisihan tidak positif", () => {
    expect(r.current!.dailySaving.numerator).toBeLessThanOrEqual(0);
    expect(r.maxCut!.dailySaving.numerator).toBeLessThanOrEqual(0);
  });
});

describe("S-08 dan S-09: batas tepat pola saat ini", () => {
  test("S-08: REALISTIS, perkiraan 10 hari", () => {
    const r = run("S-08");
    expect(r.verdict).toBe("REALISTIS");
    expect(r.estimatedDays).toBe(10);
  });
  test("S-09: TIDAK_REALISTIS tanpa tersier, kebutuhan 50.001, perkiraan 11, tambahan 1", () => {
    const r = run("S-09");
    expect(r.verdict).toBe("TIDAK_REALISTIS");
    expect(r.dailyNeed).toBe(50_001);
    expect(r.current?.estimatedDays).toBe(11);
    expect(r.current?.extraIncomePerDay).toBe(1);
  });
});

describe("caution dan validasi masukan", () => {
  test("caution false untuk HEALTHY, true untuk CAUTION", () => {
    expect(run("S-02").caution).toBe(false);
    expect(
      simulate({ ...inputOf("S-02"), healthStatus: "CAUTION" }).caution,
    ).toBe(true);
  });

  test.each([
    ["targetDays 0", { targetDays: 0 }],
    ["targetDays 1.826", { targetDays: 1_826 }],
    ["targetDays pecahan", { targetDays: 1.5 }],
    ["targetAmount 0", { targetAmount: 0 }],
    ["targetAmount di atas batas", { targetAmount: 1_000_000_000 }],
    ["dayCount 0", { dayCount: 0 }],
  ])("menolak %s", (_name, patch) => {
    expect(() => simulate({ ...inputOf("S-02"), ...patch })).toThrow(
      RangeError,
    );
  });

  test("perbandingan tetap tepat untuk bilangan besar (BigInt)", () => {
    // I - E besar sehingga G × T melampaui 2^53.
    const r = simulate({
      totalIncome: 4_000_000_000_000,
      totalExpense: 0,
      expenseTersier: 0,
      currentBalance: 0,
      dayCount: 1,
      healthStatus: "HEALTHY",
      targetAmount: 999_999_999,
      targetDays: 1_825,
    });
    expect(r.verdict).toBe("REALISTIS");
    expect(r.current?.estimatedDays).toBe(1);
  });
});

describe("roundFractionHalfUp", () => {
  test.each([
    [{ numerator: 74_250_000, denominator: 1_400 }, 53_036],
    [{ numerator: 41_300_000, denominator: 1_400 }, 29_500],
    [{ numerator: 3, denominator: 2 }, 2],
  ])("%p menjadi %p", (fraction, expected) => {
    expect(roundFractionHalfUp(fraction, 0)).toBe(expected);
  });
});
