import { describe, expect, test } from "bun:test";

import { DATASET_MESSAGES, formatRowIssue } from "../messages";

// Teks persis PRD Lampiran B.
describe("pesan per baris V-01 sampai V-13", () => {
  test.each([
    ["V-01", "Baris 4: Tanggal wajib diisi."],
    [
      "V-02",
      'Baris 4: Tanggal "14/11/2026" tidak valid. Gunakan format YYYY-MM-DD.',
    ],
    ["V-03", "Baris 4: Tanggal tidak boleh melebihi hari ini."],
    ["V-04", "Baris 4: Nama Transaksi wajib diisi."],
    ["V-05", "Baris 4: Nama Transaksi maksimal 100 karakter."],
    ["V-06", "Baris 4: Nominal harus berupa angka."],
    ["V-07", "Baris 4: Nominal harus lebih dari 0."],
    ["V-08", "Baris 4: Nominal harus bilangan bulat rupiah."],
    ["V-09", "Baris 4: Nominal melebihi batas 999.999.999."],
    ["V-10", "Baris 4: Tipe harus Pemasukan atau Pengeluaran."],
    [
      "V-11",
      "Baris 4: Jenis Pengeluaran wajib diisi (Primer, Sekunder, atau Tersier).",
    ],
    ["V-12", "Baris 4: Jenis Pengeluaran harus dikosongkan untuk Pemasukan."],
    [
      "V-13",
      "Baris 4: Jenis Pengeluaran harus Primer, Sekunder, atau Tersier.",
    ],
  ] as const)("%s", (code, expected) => {
    expect(formatRowIssue(code, { row: 4, value: "14/11/2026" })).toBe(
      expected,
    );
  });
});

describe("pesan tingkat dataset dan file", () => {
  test("V-14, F-01, F-02, F-08", () => {
    expect(DATASET_MESSAGES["V-14"]).toBe(
      "Saldo Kas Awal harus bilangan bulat, 0 sampai 999.999.999.",
    );
    expect(DATASET_MESSAGES["F-01"]).toBe(
      "Format file tidak didukung. Gunakan file .xlsx, .xls, atau .csv.",
    );
    expect(DATASET_MESSAGES["F-02"]).toBe("Ukuran file melebihi 5 MB.");
    expect(DATASET_MESSAGES["F-08"]).toBe(
      "Rentang tanggal melebihi 366 hari. Pisahkan data per periode lalu unggah terpisah.",
    );
  });

  test("F-05 memuat jumlah baris", () => {
    expect(DATASET_MESSAGES["F-05"](5_001)).toBe(
      "Jumlah baris data harus 1 sampai 5.000. File Anda memuat 5.001 baris.",
    );
  });
});
