import { describe, expect, test } from "bun:test";

import {
  AUTH_MESSAGES,
  WARNING_MESSAGES,
  formatBasicWarning,
} from "../messages";

// PRD Lampiran B dan K-70.

describe("templat W-01 dan W-02", () => {
  test("W-01 memakai tanggal panjang Indonesia", () => {
    expect(WARNING_MESSAGES["W-01"]({ dMax: "2026-11-14" })).toBe(
      "Transaksi terakhir bertanggal 14 November 2026. Prediksi dihitung terhadap tanggal tersebut, bukan hari ini.",
    );
  });

  test("W-01 melintasi bulan", () => {
    expect(WARNING_MESSAGES["W-01"]({ dMax: "2026-12-05" })).toBe(
      "Transaksi terakhir bertanggal 5 Desember 2026. Prediksi dihitung terhadap tanggal tersebut, bukan hari ini.",
    );
  });

  test("W-02 memakai N_hari", () => {
    expect(WARNING_MESSAGES["W-02"]({ dayCount: 14 })).toBe(
      "Periode data hanya 14 hari. Hasil lebih akurat bila data mencakup satu siklus uang saku penuh (sekitar satu bulan).",
    );
  });

  test("formatBasicWarning memilih templat sesuai kode", () => {
    expect(formatBasicWarning({ code: "W-01", dMax: "2026-11-14" })).toBe(
      WARNING_MESSAGES["W-01"]({ dMax: "2026-11-14" }),
    );
    expect(formatBasicWarning({ code: "W-02", dayCount: 27 })).toBe(
      WARNING_MESSAGES["W-02"]({ dayCount: 27 }),
    );
  });

  test("W-01 menolak tanggal tidak valid", () => {
    expect(() => WARNING_MESSAGES["W-01"]({ dMax: "2026-11-31" })).toThrow(
      RangeError,
    );
  });
});

describe("pesan autentikasi tidak berubah", () => {
  test("A-01 dan A-02", () => {
    expect(AUTH_MESSAGES).toEqual({
      "A-01": "Masuk dengan Google tidak berhasil. Silakan coba lagi.",
      "A-02": "Keluar tidak berhasil. Silakan coba lagi.",
    });
  });
});

describe("aturan teks", () => {
  const texts = [
    ...Object.values(AUTH_MESSAGES),
    WARNING_MESSAGES["W-01"]({ dMax: "2026-11-14" }),
    WARNING_MESSAGES["W-02"]({ dayCount: 14 }),
  ];

  test.each(texts)("tanpa tanda hubung panjang: %p", (text) => {
    expect(text).not.toMatch(/[–—]/);
  });
});

describe("templat W-03 dan W-04 (Lampiran B)", () => {
  test("W-03", () => {
    expect(WARNING_MESSAGES["W-03"]()).toBe(
      "Data pengeluaran belum cukup untuk membentuk tren (minimal 3 hari berbeda yang memiliki pengeluaran). Prediksi tanggal habis tidak tersedia.",
    );
  });

  test("W-04", () => {
    expect(WARNING_MESSAGES["W-04"]()).toBe(
      "Prediksi mengasumsikan pola pengeluaran pada periode ini berlanjut dan tidak memperhitungkan pemasukan baru.",
    );
  });
});
