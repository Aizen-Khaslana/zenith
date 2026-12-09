import { describe, expect, test } from "bun:test";

import { MAX_AMOUNT } from "@/lib/config/constants";
import { applyNominalEdit, digitsToValue } from "@/lib/format/nominal-input";

import {
  amountTextToInputValue,
  countFilledRows,
  editorSnapshot,
  inputValueToAmountText,
  isBlankRow,
  overLimitMessage,
  rowIssueMessages,
  toRowIssueCode,
  uploadReplaceNote,
} from "../sheets-notes";

describe("amountTextToInputValue (KD-23)", () => {
  test("digit murni menjadi angka", () => {
    expect(amountTextToInputValue("45000")).toBe(45000);
    expect(amountTextToInputValue(" 2000000 ")).toBe(2000000);
  });

  test("kosong, desimal, negatif, dan huruf menjadi null", () => {
    expect(amountTextToInputValue("")).toBeNull();
    expect(amountTextToInputValue("12.5")).toBeNull();
    expect(amountTextToInputValue("-5000")).toBeNull();
    expect(amountTextToInputValue("dua ribu")).toBeNull();
  });

  test("nilai tetap bilangan bulat murni saat kembali ke state", () => {
    expect(inputValueToAmountText(3000000)).toBe("3000000");
    expect(inputValueToAmountText(null)).toBe("");
  });

  test("tempelan Rp3.000.000,00 dan huruf menghasilkan angka bulat", () => {
    const pasted = applyNominalEdit({
      raw: "Rp3.000.000,00",
      caret: 14,
      previous: "",
    });
    expect(pasted?.display).toBe("3.000.000");
    expect(inputValueToAmountText(digitsToValue(pasted!.digits))).toBe(
      "3000000",
    );
    const typed = applyNominalEdit({ raw: "45a", caret: 3, previous: "45" });
    expect(typed?.digits).toBe("45");
  });

  test("nilai di atas MAX_AMOUNT tetap utuh, tidak dipotong", () => {
    const over = applyNominalEdit({
      raw: "3000000000",
      caret: 10,
      previous: "300.000.000",
    });
    expect(over?.digits).toBe("3000000000");
  });
});

describe("overLimitMessage", () => {
  test("null bila kosong atau dalam batas", () => {
    expect(overLimitMessage(null, MAX_AMOUNT, "Nominal")).toBeNull();
    expect(overLimitMessage(MAX_AMOUNT, MAX_AMOUNT, "Nominal")).toBeNull();
  });

  test("pesan menyebut batas dalam Rupiah", () => {
    expect(overLimitMessage(MAX_AMOUNT + 1, MAX_AMOUNT, "Saldo awal")).toBe(
      "Saldo awal maksimal Rp999.999.999. Kurangi angkanya agar dapat disimpan.",
    );
  });
});

describe("baris kosong dan jumlah baris berisi", () => {
  test("baris kosong bila nama dan nominal kosong", () => {
    expect(isBlankRow({ label: " ", amount: "" })).toBe(true);
    expect(isBlankRow({ label: "Makan", amount: "" })).toBe(false);
  });

  test("countFilledRows mengabaikan baris kosong", () => {
    expect(
      countFilledRows([
        { label: "", amount: "" },
        { label: "Makan", amount: "25000" },
        { label: "", amount: "5000" },
      ]),
    ).toBe(2);
  });
});

describe("rowIssueMessages", () => {
  const row = { label: "Makan", amount: "25000", date: "2026-11-01" };

  test("tanpa kode tidak ada pesan", () => {
    expect(rowIssueMessages(row, 1, [])).toEqual([]);
  });

  test("baris kosong cukup satu pesan", () => {
    expect(
      rowIssueMessages({ label: "", amount: "", date: "2026-11-01" }, 3, [
        "V-04",
        "V-06",
      ]),
    ).toEqual([
      "Baris 3: masih kosong. Isi nama dan nominal, atau hapus baris ini.",
    ]);
  });

  test("nominal di atas batas memakai pesan V-09", () => {
    expect(rowIssueMessages(row, 2, ["V-09"])).toEqual([
      "Baris 2: Nominal melebihi batas 999.999.999.",
    ]);
  });

  test("nominal bukan angka dari berkas menyertakan isi asal", () => {
    expect(
      rowIssueMessages({ ...row, amount: "12.5" }, 4, ["V-08", "V-08"]),
    ).toEqual([
      "Baris 4: Nominal harus bilangan bulat rupiah.",
      'Baris 4: isi nominal asal "12.5".',
    ]);
  });

  test("V-02 menyertakan teks tanggal", () => {
    expect(
      rowIssueMessages({ ...row, date: "2026-13-01" }, 1, ["V-02"]),
    ).toEqual([
      'Baris 1: Tanggal "2026-13-01" tidak valid. Gunakan format YYYY-MM-DD.',
    ]);
  });
});

describe("toRowIssueCode", () => {
  test("hanya V-01 sampai V-13", () => {
    expect(toRowIssueCode("V-01")).toBe("V-01");
    expect(toRowIssueCode("V-13")).toBe("V-13");
    expect(toRowIssueCode("V-14")).toBeNull();
    expect(toRowIssueCode("F-05")).toBeNull();
    expect(toRowIssueCode(null)).toBeNull();
  });
});

describe("uploadReplaceNote (KD-27)", () => {
  test("tabel kosong", () => {
    expect(uploadReplaceNote(0, "Simpan dan analisis")).toBe(
      "Isi berkas akan mengisi tabel transaksi. Perubahan baru tersimpan setelah Anda menekan Simpan dan analisis.",
    );
  });

  test("tabel berisi menyebut jumlah baris berpemisah ribuan", () => {
    expect(uploadReplaceNote(1200, "Simpan dan analisis")).toBe(
      "Isi berkas akan menggantikan 1.200 baris di tabel. Perubahan baru tersimpan setelah Anda menekan Simpan dan analisis.",
    );
  });
});

describe("editorSnapshot (K32, peringatan keluar halaman)", () => {
  const row = {
    date: "2026-11-01",
    label: "Makan",
    amount: "25000",
    type: "PENGELUARAN",
    expense_tier: "PRIMER",
    income_source: "",
  };
  const base = {
    name: "November",
    theme: "daily",
    openingBalance: 0,
    rows: [{ id: "a", ...row }],
  };

  test("id baris tidak memengaruhi sidik", () => {
    const rowWithOtherId = { id: "b", ...row };
    expect(editorSnapshot({ ...base, rows: [rowWithOtherId] })).toBe(
      editorSnapshot(base),
    );
  });

  test("perubahan nama, tema, saldo, atau sel terdeteksi", () => {
    const before = editorSnapshot(base);
    expect(editorSnapshot({ ...base, name: "Desember" })).not.toBe(before);
    expect(editorSnapshot({ ...base, theme: "travel" })).not.toBe(before);
    expect(editorSnapshot({ ...base, openingBalance: null })).not.toBe(before);
    expect(
      editorSnapshot({ ...base, rows: [{ ...row, amount: "26000" }] }),
    ).not.toBe(before);
  });

  test("menambah atau menukar urutan baris terdeteksi", () => {
    const other = { ...row, label: "Kos" };
    const two = editorSnapshot({ ...base, rows: [row, other] });
    expect(two).not.toBe(editorSnapshot(base));
    expect(editorSnapshot({ ...base, rows: [other, row] })).not.toBe(two);
  });
});
