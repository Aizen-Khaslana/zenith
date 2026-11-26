import { describe, expect, test } from "bun:test";

import { readOpeningBalance } from "../opening-balance";

const V14 = "Saldo Kas Awal harus bilangan bulat, 0 sampai 999.999.999.";

// PRD 5.2 langkah 6: Saldo Kas Awal opsional, bawaan 0, aturan V-14.
describe("readOpeningBalance", () => {
  test.each([
    ["", 0],
    ["  ", 0],
    ["0", 0],
    ["200000", 200_000],
    ["Rp200.000", 200_000],
    ["999.999.999", 999_999_999],
  ])("%p menjadi %p", (text, value) => {
    expect(readOpeningBalance(text)).toEqual({ value, error: null });
  });

  test.each(["-1", "1500,5", "1.000.000.000", "abc"])(
    "%p ditolak V-14",
    (text) => {
      expect(readOpeningBalance(text)).toEqual({ value: null, error: V14 });
    },
  );
});
