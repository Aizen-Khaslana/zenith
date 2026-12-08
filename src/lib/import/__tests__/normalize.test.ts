import { describe, expect, test } from "bun:test";

import { createTransactionInputSchema } from "@/lib/schemas/dataset";

import {
  amountTextToNumber,
  normalizeAmountValue,
  normalizeDateValue,
  normalizeLabel,
} from "../normalize";

// Kode issue pertama untuk kolom amount setelah nilai sel melewati alur
// editor: normalisasi sel, teks sel, konversi angka, lalu skema bersama.
function amountCode(cell: unknown): string | null {
  const normalized = normalizeAmountValue(cell);
  const text = typeof normalized === "number" ? String(normalized) : normalized;
  const schema = createTransactionInputSchema({ today: "2026-11-30" });
  const res = schema.safeParse({
    date: "2026-11-01",
    label: "Makan",
    amount: text.trim() === "" ? Number.NaN : amountTextToNumber(text),
    type: "PENGELUARAN",
    expense_tier: "PRIMER",
  });
  if (res.success) return null;
  const issue = res.error.issues.find((i) => i.path.includes("amount"));
  if (issue?.code !== "custom") return null;
  return (issue.params as { code?: string } | undefined)?.code ?? null;
}

describe("normalizeAmountValue (PRD 6.3)", () => {
  test.each([
    ["15000,00", 15_000],
    ["15.000", 15_000],
    ["1.500.000", 1_500_000],
    ["Rp18.000", 18_000],
    ["Rp 18.000", 18_000],
    [" 18000 ", 18_000],
  ])("%p menjadi %p", (cell, expected) => {
    expect(normalizeAmountValue(cell)).toBe(expected);
  });

  test("15.000,50 menjadi angka berdesimal yang ditolak V-08", () => {
    expect(normalizeAmountValue("15.000,50")).toBe(15_000.5);
    expect(amountCode("15.000,50")).toBe("V-08");
  });

  test("1.5 tidak dianggap 15 (titik bukan kelompok tiga digit) dan ditolak", () => {
    expect(normalizeAmountValue("1.5")).toBe("1.5");
    expect(amountCode("1.5")).toBe("V-08");
  });

  test.each(["15000,00", "15.000", "1.500.000"])(
    "%p diterima skema",
    (cell) => {
      expect(amountCode(cell)).toBeNull();
    },
  );

  test.each(["18k", "abc", "1e5", "20.00.000"])("%p ditolak V-06", (cell) => {
    expect(amountCode(cell)).toBe("V-06");
  });

  test("angka dari sel Excel dikembalikan apa adanya", () => {
    expect(normalizeAmountValue(15_000)).toBe(15_000);
    expect(amountCode(15_000.5)).toBe("V-08");
  });
});

describe("normalizeDateValue (PRD 6.3)", () => {
  test("serial Excel dikonversi dengan aritmetika kalender", () => {
    expect(normalizeDateValue(46_327)).toBe("2026-11-01");
    expect(normalizeDateValue(46_356)).toBe("2026-11-30");
    expect(normalizeDateValue(46_357)).toBe("2026-12-01");
    // Bagian jam pada serial diabaikan.
    expect(normalizeDateValue(46_327.75)).toBe("2026-11-01");
  });

  test.each([
    ["01/11/2026", "2026-11-01"],
    ["1/11/2026", "2026-11-01"],
    ["30/11/2026", "2026-11-30"],
    ["2026-11-02", "2026-11-02"],
  ])("%p menjadi %p", (cell, expected) => {
    expect(normalizeDateValue(cell)).toBe(expected);
  });

  test.each(["01/11/26", "11-01-2026", "tanggal"])(
    "%p tidak diubah sehingga ditolak V-02",
    (cell) => {
      expect(normalizeDateValue(cell)).toBe(cell);
    },
  );
});

describe("normalizeLabel (PRD 6.3, AC-01.13)", () => {
  test.each([
    ["=Makan", "Makan"],
    ["+Makan", "Makan"],
    ["-Makan", "Makan"],
    ["@Makan", "Makan"],
    ["=+@SUM(A1)", "SUM(A1)"],
    ["  Makan   siang  ", "Makan siang"],
    ["Makan-siang", "Makan-siang"],
  ])("%p menjadi %p", (cell, expected) => {
    expect(normalizeLabel(cell)).toBe(expected);
  });
});

describe("amountTextToNumber", () => {
  test.each([
    ["25000", 25_000],
    ["15000.5", 15_000.5],
    ["-5", -5],
  ])("%p menjadi %p", (text, expected) => {
    expect(amountTextToNumber(text)).toBe(expected);
  });

  test.each(["", "1e5", "15.000,00", "Rp1000"])("%p menjadi NaN", (text) => {
    expect(amountTextToNumber(text)).toBeNaN();
  });
});
