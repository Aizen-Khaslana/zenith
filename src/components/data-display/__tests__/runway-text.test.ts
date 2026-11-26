import { describe, expect, test } from "bun:test";

import {
  burnRateText,
  predictionHeadline,
  predictionLabel,
  predictionSentence,
  runwayHeadline,
} from "../runway-text";

// Teks status runway dan prediksi (PRD 5.4 AC-03.1 sampai AC-03.8).
describe("runwayHeadline", () => {
  test.each([
    ["NORMAL", 6.4, "6,4 hari"],
    ["NORMAL", 35.2, "35,2 hari"],
    ["HABIS", 0, "Kas sudah habis"],
    ["TIDAK_TERHINGGA", null, "Tidak terhingga (tidak ada pengeluaran)"],
  ] as const)("%s %p menjadi %p", (status, days, expected) => {
    expect(runwayHeadline(status, days)).toBe(expected);
  });
});

describe("burnRateText", () => {
  test("Rp95.500 per hari (AC-03.1)", () => {
    expect(burnRateText(95_500)).toBe("Rp95.500 per hari");
  });
});

describe("prediksi tanggal habis", () => {
  test.each([
    ["DIPREDIKSI", "2026-11-19", "19 November 2026", "Prediksi tren (regresi)"],
    [
      "ESTIMASI_RATA_RATA",
      "2026-11-24",
      "24 November 2026",
      "Estimasi rata-rata",
    ],
    [
      "TIDAK_HABIS",
      null,
      "Tidak diprediksi habis dalam 365 hari",
      "Prediksi tren (regresi)",
    ],
    ["SUDAH_HABIS", null, "Kas sudah habis", "Prediksi tren (regresi)"],
    [
      "DATA_TIDAK_CUKUP",
      null,
      "Belum dapat diprediksi",
      "Prediksi tren (regresi)",
    ],
  ] as const)("%s", (status, date, headline, label) => {
    expect(predictionHeadline(status, date)).toBe(headline);
    expect(predictionLabel(status)).toBe(label);
  });
});

describe("predictionSentence (kartu Dashboard, K-89)", () => {
  test.each([
    ["DIPREDIKSI", "2026-11-19", "Prediksi tren (regresi): 19 November 2026"],
    [
      "ESTIMASI_RATA_RATA",
      "2026-11-24",
      "Estimasi rata-rata: 24 November 2026",
    ],
    ["TIDAK_HABIS", null, "Tidak diprediksi habis dalam 365 hari"],
    [
      "DATA_TIDAK_CUKUP",
      null,
      "Data pengeluaran belum cukup untuk memprediksi tanggal habis",
    ],
    ["SUDAH_HABIS", null, null],
  ] as const)("%s", (status, date, expected) => {
    expect(predictionSentence(status, date)).toBe(expected);
  });
});
