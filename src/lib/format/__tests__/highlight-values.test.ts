import { describe, expect, test } from "bun:test";

import { splitHighlightedValues } from "../highlight-values";

const highlighted = (text: string) =>
  splitHighlightedValues(text)
    .filter((s) => s.highlight)
    .map((s) => s.text);

const joined = (text: string) =>
  splitHighlightedValues(text)
    .map((s) => s.text)
    .join("");

// K31: nilai uang dan persen di teks narasi disorot, teks tidak berubah.
describe("splitHighlightedValues", () => {
  test("satu nilai", () => {
    expect(splitHighlightedValues("Sisa saldo Rp3.879 saja")).toEqual([
      { text: "Sisa saldo ", highlight: false },
      { text: "Rp3.879", highlight: true },
      { text: " saja", highlight: false },
    ]);
  });

  test("banyak nilai dalam satu kalimat, termasuk bentuk ringkas", () => {
    expect(
      highlighted(
        "Primer Rp4,7jt (19,7%) dan Tersier Rp768rb, total Rp1.628.004.",
      ),
    ).toEqual(["Rp4,7jt", "19,7%", "Rp768rb", "Rp1.628.004"]);
  });

  test("nilai negatif", () => {
    expect(highlighted("Selisih bersih -Rp1.371.996 bulan ini")).toEqual([
      "-Rp1.371.996",
    ]);
  });

  test("nilai di akhir kalimat tanpa titik penutup", () => {
    const text = "Batas aman Rp46.151 per hari.";
    expect(highlighted(text)).toEqual(["Rp46.151"]);
    expect(splitHighlightedValues(text).at(-1)).toEqual({
      text: " per hari.",
      highlight: false,
    });
    expect(highlighted("Hemat Rp3.879.")).toEqual(["Rp3.879"]);
    expect(highlighted("Naik 25,0%.")).toEqual(["25,0%"]);
  });

  test("Rp tanpa angka tidak cocok", () => {
    expect(highlighted("Nominal dalam Rp belum tersedia.")).toEqual([]);
  });

  test("teks tanpa nilai tetap satu segmen biasa", () => {
    const text = "Saldo cukup untuk 7,7 hari sampai 14 November 2026.";
    expect(splitHighlightedValues(text)).toEqual([{ text, highlight: false }]);
  });

  test("teks dari template", () => {
    expect(
      splitHighlightedValues(
        "Pangkas Tersier 25,0% agar hemat Rp3.879 per hari.",
      ),
    ).toEqual([
      { text: "Pangkas Tersier ", highlight: false },
      { text: "25,0%", highlight: true },
      { text: " agar hemat ", highlight: false },
      { text: "Rp3.879", highlight: true },
      { text: " per hari.", highlight: false },
    ]);
  });

  test("gabungan segmen selalu sama dengan teks asli", () => {
    for (const text of [
      "",
      "Rp",
      "50% dari Rp1.000.000, lalu -Rp200rb.",
      "Kode A1% tidak dianggap persen",
    ]) {
      expect(joined(text)).toBe(text);
    }
  });

  test("hari, tanggal, dan angka lain tidak disorot", () => {
    expect(
      highlighted(
        "Dalam 30 hari, 12 transaksi, sejak 2026-11-01, sekitar 7,7 hari.",
      ),
    ).toEqual([]);
  });
});
