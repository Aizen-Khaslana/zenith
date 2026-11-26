import { describe, expect, test } from "bun:test";

import { MAX_FILE_BYTES } from "@/lib/config/constants";

import { checkUploadFile } from "../file-check";

// PRD 5.2 langkah 2: ekstensi (F-01) dan ukuran (F-02) diperiksa sebelum parsing.
describe("checkUploadFile", () => {
  test.each([
    "keuangan.xlsx",
    "keuangan.xls",
    "keuangan.csv",
    "KEUANGAN.CSV",
    "data.bulan.ini.Xlsx",
  ])("menerima %p", (name) => {
    expect(checkUploadFile({ name, size: 1_000 })).toBeNull();
  });

  test.each([
    "keuangan.pdf",
    "keuangan.txt",
    "keuangan.xlsm",
    "keuangan",
    "keuangan.csv.exe",
    ".csv",
    "",
  ])("menolak %p dengan F-01", (name) => {
    expect(checkUploadFile({ name, size: 1_000 })).toBe("F-01");
  });

  test("tepat 5.242.880 byte diterima", () => {
    expect(checkUploadFile({ name: "a.csv", size: MAX_FILE_BYTES })).toBeNull();
  });

  test("5.242.881 byte ditolak F-02 (AC-01.4)", () => {
    expect(checkUploadFile({ name: "a.csv", size: MAX_FILE_BYTES + 1 })).toBe(
      "F-02",
    );
  });

  test("ekstensi diperiksa lebih dulu daripada ukuran", () => {
    expect(checkUploadFile({ name: "a.pdf", size: MAX_FILE_BYTES + 1 })).toBe(
      "F-01",
    );
  });

  test("berkas kosong 0 byte lolos pemeriksaan awal", () => {
    expect(checkUploadFile({ name: "a.csv", size: 0 })).toBeNull();
  });
});
