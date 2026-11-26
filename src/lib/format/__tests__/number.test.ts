import { describe, expect, test } from "bun:test";

import { formatDecimal, formatPercent } from "../number";

// Angka desimal Indonesia: koma desimal, titik ribuan (PRD 5.1, 7.8).
// Nilai sudah dibulatkan pemanggil; fungsi ini hanya menulis.
describe("formatDecimal", () => {
  test.each([
    [6.4, 1, "6,4"],
    [23.6, 1, "23,6"],
    [5, 1, "5,0"],
    [0, 1, "0,0"],
    [-0, 1, "0,0"],
    [-30, 1, "-30,0"],
    [35.2, 1, "35,2"],
    [1825, 0, "1.825"],
    [1234.5, 1, "1.234,5"],
    [95500, 0, "95.500"],
  ])("%p dengan %p desimal menjadi %p", (value, decimals, expected) => {
    expect(formatDecimal(value, decimals)).toBe(expected);
  });

  test.each([Number.NaN, Number.POSITIVE_INFINITY])("menolak %p", (value) => {
    expect(() => formatDecimal(value, 1)).toThrow(RangeError);
  });
});

describe("formatPercent", () => {
  test.each([
    [23.6, "23,6%"],
    [-30, "-30,0%"],
    [0, "0,0%"],
    [49.3, "49,3%"],
    [100, "100,0%"],
  ])("%p menjadi %p", (value, expected) => {
    expect(formatPercent(value)).toBe(expected);
  });
});
