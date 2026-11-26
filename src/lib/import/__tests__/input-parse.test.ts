import { describe, expect, test } from "bun:test";

import { parseNumberInput } from "../input-parse";

// Isian angka pada formulir (Saldo Kas Awal, Nominal). Hasilnya divalidasi
// skema Zod bersama, jadi teks yang tidak dikenali dikembalikan apa adanya.
describe("parseNumberInput", () => {
  test.each([
    ["200000", 200_000],
    ["200.000", 200_000],
    ["Rp200.000", 200_000],
    ["Rp 200.000", 200_000],
    ["  18000 ", 18_000],
    ["1.337.000", 1_337_000],
    ["0", 0],
    ["-5", -5],
    ["1500,5", 1500.5],
    ["1.500,5", 1500.5],
    ["999.999.999", 999_999_999],
  ])("%p menjadi %p", (text, expected) => {
    expect(parseNumberInput(text)).toBe(expected);
  });

  test.each(["", "   "])("isian kosong %p menjadi undefined", (text) => {
    expect(parseNumberInput(text)).toBeUndefined();
  });

  test.each(["abc", "12a", "1.50", "1,5,0", "Rp", "20.00.000", "1e5"])(
    "teks tidak dikenali %p dikembalikan apa adanya",
    (text) => {
      expect(parseNumberInput(text)).toBe(text);
    },
  );
});
