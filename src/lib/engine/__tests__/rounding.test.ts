import { describe, expect, test } from "bun:test";

import { roundBurnRate, roundHalfUpRatio, roundRunwayDays } from "../rounding";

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
