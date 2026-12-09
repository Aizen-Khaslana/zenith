import { describe, expect, test } from "bun:test";

import {
  formatRupiah,
  formatRupiahAxis,
  formatRupiahCompact,
} from "../rupiah";

// PRD 5.1: format Rp1.337.000, negatif -Rp300.000. Pembulatan oleh pemanggil (7.8).
describe("formatRupiah", () => {
  test.each([
    [0, "Rp0"],
    [5, "Rp5"],
    [999, "Rp999"],
    [1000, "Rp1.000"],
    [38312, "Rp38.312"],
    [200000, "Rp200.000"],
    [1337000, "Rp1.337.000"],
    [999999999, "Rp999.999.999"],
    [1000000000, "Rp1.000.000.000"],
  ])("memformat %p menjadi %p", (value, expected) => {
    expect(formatRupiah(value)).toBe(expected);
  });

  test.each([
    [-1, "-Rp1"],
    [-300000, "-Rp300.000"],
    [-1337000, "-Rp1.337.000"],
  ])("memformat negatif %p menjadi %p", (value, expected) => {
    expect(formatRupiah(value)).toBe(expected);
  });

  test("nol negatif ditulis Rp0", () => {
    expect(formatRupiah(-0)).toBe("Rp0");
  });

  test.each([38312.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    "menolak nilai bukan bilangan bulat aman %p",
    (value) => {
      expect(() => formatRupiah(value)).toThrow(RangeError);
    },
  );
});

// Label sumbu grafik: ringkas, bukan nilai pasti.
describe("formatRupiahCompact", () => {
  test.each([
    [0, "Rp0"],
    [950, "Rp950"],
    [40_000, "Rp40rb"],
    [160_000, "Rp160rb"],
    [95_500, "Rp96rb"],
    [999_499, "Rp999rb"],
    [1_000_000, "Rp1jt"],
    [1_500_000, "Rp1,5jt"],
    [1_337_000, "Rp1,3jt"],
    [12_000_000, "Rp12jt"],
  ])("memformat %p menjadi %p", (value, expected) => {
    expect(formatRupiahCompact(value)).toBe(expected);
  });

  test("negatif diberi tanda", () => {
    expect(formatRupiahCompact(-40_000)).toBe("-Rp40rb");
  });
});

describe("formatRupiahAxis (KD-21)", () => {
  test.each([
    [0, "Rp0"],
    [500, "Rp500"],
    [500_000, "Rp500rb"],
    [1_000_000, "Rp1jt"],
    [1_500_000, "Rp1,5jt"],
    [2_250_000, "Rp2,25jt"],
    [1_050_000, "Rp1,05jt"],
    [12_500, "Rp12,5rb"],
  ])("%p menjadi %p", (value, text) => {
    expect(formatRupiahAxis(value)).toBe(text);
  });
});
