import { describe, expect, test } from "bun:test";

import {
  roundAllocationPercent,
  roundBurnRate,
  roundHalfUpRatio,
  roundNcfPercent,
  roundRunwayDays,
  roundRunwayGap,
  truncateRatio,
} from "../rounding";

// PRD 7.8: B dan R dibulatkan setengah ke atas untuk tampilan. Pembulatan
// dihitung dari pecahan bilangan bulat, sehingga hasil kasus seri tidak
// bergantung pada perilaku galat bilangan desimal.

describe("roundHalfUpRatio", () => {
  test.each([
    // [pembilang, penyebut, desimal, hasil]
    [3, 2, 0, 2], // 1,5 seri ke atas
    [5, 2, 0, 3], // 2,5 seri ke atas (bukan pembulatan bankir)
    [1, 2, 0, 1], // 0,5
    [1, 3, 0, 0],
    [2, 3, 0, 1],
    [0, 5, 0, 0],
    [7, 1, 0, 7],
    [1_000_001, 2, 0, 500_001], // B = 500.000,5
    [999_999, 2, 0, 500_000], // B = 499.999,5
    [64, 10, 1, 6.4],
    [645, 100, 1, 6.5], // 6,45 seri ke atas
    [644, 100, 1, 6.4],
    [6_449_999, 1_000_000, 1, 6.4], // tepat di bawah seri
    [115, 100, 1, 1.2], // 1,15 seri ke atas
    [105, 100, 1, 1.1], // 1,05 seri ke atas
    [1, 20, 1, 0.1], // 0,05
    [1, 21, 1, 0], // 0,047...
    [99_999, 100_000, 1, 1], // 0,99999
  ])("%p / %p dengan %p desimal = %p", (num, den, decimals, expected) => {
    expect(roundHalfUpRatio(num, den, decimals)).toBe(expected);
  });

  test("tetap tepat untuk bilangan besar", () => {
    // S_now terbesar sekitar 5.000 × 999.999.999 dengan N_hari 366.
    const balance = 999_999_999 + 5_000 * 999_999_999;
    expect(roundHalfUpRatio(balance * 366, 1, 1)).toBe(balance * 366);
    expect(roundHalfUpRatio(2 * balance + 1, 2, 0)).toBe(balance + 1);
  });

  test.each([
    ["pembilang negatif", -1, 2, 0],
    ["penyebut nol", 1, 0, 0],
    ["penyebut negatif", 1, -2, 0],
    ["pembilang pecahan", 1.5, 2, 0],
    ["penyebut pecahan", 1, 2.5, 0],
    ["desimal negatif", 1, 2, -1],
    ["desimal pecahan", 1, 2, 0.5],
  ])("menolak %s", (_name, num, den, decimals) => {
    expect(() => roundHalfUpRatio(num, den, decimals)).toThrow(RangeError);
  });
});

describe("roundBurnRate", () => {
  test.each([
    [1_337_000, 14, 95_500], // D-01
    [1_300_000, 7, 185_714], // D-02: 185.714,28
    [1_090_000, 14, 77_857], // D-13: 77.857,14
    [800_001, 4, 200_000], // D-15b: 200.000,25
    [1_000_001, 2, 500_001], // seri ke atas
    [0, 4, 0], // D-04
  ])("E %p dalam %p hari = %p", (totalExpense, dayCount, expected) => {
    expect(roundBurnRate({ totalExpense, dayCount })).toBe(expected);
  });
});

describe("roundRunwayDays", () => {
  test.each([
    [613_000, 1_337_000, 14, 6.4], // D-01: 6,4188
    [395_000, 105_000, 2, 7.5], // D-05: 7,5238
    [815_000, 185_000, 8, 35.2], // D-08: 35,243
    [150_000, 850_000, 5, 0.9], // D-16: 0,882
    [199_999, 800_001, 4, 1], // D-15b: 0,99999
    [23, 40, 2, 1.2], // 1,15 seri ke atas
  ])(
    "S_now %p, E %p, N_hari %p = %p",
    (currentBalance, totalExpense, dayCount, expected) => {
      expect(
        roundRunwayDays({
          runwayStatus: "NORMAL",
          currentBalance,
          totalExpense,
          dayCount,
        }),
      ).toBe(expected);
    },
  );

  test("HABIS bernilai 0", () => {
    expect(
      roundRunwayDays({
        runwayStatus: "HABIS",
        currentBalance: -300_000,
        totalExpense: 1_300_000,
        dayCount: 7,
      }),
    ).toBe(0);
  });

  test("TIDAK_TERHINGGA bernilai null", () => {
    expect(
      roundRunwayDays({
        runwayStatus: "TIDAK_TERHINGGA",
        currentBalance: 1_500_000,
        totalExpense: 0,
        dayCount: 4,
      }),
    ).toBeNull();
  });
});

// PRD 7.8: NCF_ratio dipotong ke arah nol (agar 19,999% tidak tampil 20,0%).
describe("truncateRatio", () => {
  test.each([
    [236, 10, 1, 23.6],
    [199_999, 10_000, 1, 19.9], // 19,9999 tidak menjadi 20,0
    [-300, 10, 1, -30],
    [-1, 3, 1, -0.3], // -0,333 dipotong ke arah nol
    [-1, 30, 1, 0], // -0,033 menjadi 0
    [0, 7, 1, 0],
    [5, 1, 0, 5],
  ])("%p / %p dengan %p desimal = %p", (num, den, decimals, expected) => {
    expect(truncateRatio(num, den, decimals)).toBe(expected);
  });

  test("hasil nol tidak bertanda negatif", () => {
    expect(Object.is(truncateRatio(-1, 30, 1), -0)).toBe(false);
  });

  test.each([
    ["penyebut nol", 1, 0, 1],
    ["pembilang pecahan", 1.5, 2, 1],
    ["desimal negatif", 1, 2, -1],
  ])("menolak %s", (_name, num, den, decimals) => {
    expect(() => truncateRatio(num, den, decimals)).toThrow(RangeError);
  });
});

describe("roundNcfPercent", () => {
  test.each([
    [1_750_000, 1_337_000, 23.6], // D-01
    [1_000_000, 1_300_000, -30], // D-02
    [300_000, 300_000, 0], // D-07
    [1_500_000, 0, 100], // D-04
    [1_000_000, 800_000, 20], // D-15
    [1_000_000, 800_001, 19.9], // D-15(b)
    [100_000, 80_001, 19.9], // AC-02.5
    [1_000_000, 850_000, 15], // D-16
  ])("I %p, E %p = %p%", (totalIncome, totalExpense, expected) => {
    expect(roundNcfPercent({ totalIncome, totalExpense })).toBe(expected);
  });

  test("I_total = 0: tidak tersedia (D-03)", () => {
    expect(
      roundNcfPercent({ totalIncome: 0, totalExpense: 300_000 }),
    ).toBeNull();
  });
});

// PRD 7.8: ρ satu desimal, setengah ke atas.
describe("roundAllocationPercent", () => {
  test.each([
    [463_000, 1_337_000, 34.6], // D-01 Primer
    [215_000, 1_337_000, 16.1], // D-01 Sekunder
    [659_000, 1_337_000, 49.3], // D-01 Tersier
    [1, 2_000, 0.1], // 0,05 seri ke atas
    [0, 1_337_000, 0],
  ])("%p dari %p = %p%", (tier, total, expected) => {
    expect(roundAllocationPercent(tier, total)).toBe(expected);
  });

  test("E = 0: tidak tersedia (D-04)", () => {
    expect(roundAllocationPercent(0, 0)).toBeNull();
  });
});

// PRD 7.4 dan K-85: selisih R - n dibulatkan dari nilai mutlaknya, arah dengan kata.
describe("roundRunwayGap", () => {
  test("D-01: R 6,4188 dan n = 5, regresi lebih cepat 1,4 hari (AC-03.1)", () => {
    expect(
      roundRunwayGap(
        { currentBalance: 613_000, totalExpense: 1_337_000, dayCount: 14 },
        5,
      ),
    ).toEqual({ days: 1.4, direction: "REGRESSION_EARLIER" });
  });

  test("D-08: R 35,24 dan n = 11, regresi lebih cepat 24,2 hari", () => {
    expect(
      roundRunwayGap(
        { currentBalance: 815_000, totalExpense: 185_000, dayCount: 8 },
        11,
      ),
    ).toEqual({ days: 24.2, direction: "REGRESSION_EARLIER" });
  });

  test("R lebih kecil dari n: regresi lebih lambat", () => {
    // R = 100 × 2 / 40 = 5, n = 7: selisih 2,0
    expect(
      roundRunwayGap({ currentBalance: 100, totalExpense: 40, dayCount: 2 }, 7),
    ).toEqual({ days: 2, direction: "REGRESSION_LATER" });
  });

  test("R sama dengan n: tanpa selisih", () => {
    expect(
      roundRunwayGap({ currentBalance: 100, totalExpense: 40, dayCount: 2 }, 5),
    ).toEqual({ days: 0, direction: "SAME" });
  });

  test("seri setengah ke atas dari nilai mutlak", () => {
    // R = 23 × 2 / 40 = 1,15; n = 0: 1,15 menjadi 1,2
    expect(
      roundRunwayGap({ currentBalance: 23, totalExpense: 40, dayCount: 2 }, 0)
        .days,
    ).toBe(1.2);
    // R = 1,15; n = 2,3 tidak mungkin; n = 2: |1,15 - 2| = 0,85 menjadi 0,9
    expect(
      roundRunwayGap({ currentBalance: 23, totalExpense: 40, dayCount: 2 }, 2),
    ).toEqual({ days: 0.9, direction: "REGRESSION_LATER" });
  });
});
