import { describe, expect, test } from "bun:test";

import {
  emptyManualRow,
  toRawTransaction,
  validateManualRow,
} from "../manual-row";

// PRD 5.2 Input Manual: setiap sel divalidasi skema Zod bersama (V-01 sampai
// V-13) dengan pesan Lampiran B. Nomor baris dimulai dari 1.

const TODAY = "2026-11-14";
const valid = {
  ...emptyManualRow("a"),
  date: "2026-11-10",
  label: "Makan siang",
  amount: "20.000",
  type: "PENGELUARAN" as const,
  tier: "PRIMER" as const,
};

describe("emptyManualRow", () => {
  test("baris baru kosong", () => {
    expect(emptyManualRow("x")).toEqual({
      key: "x",
      date: "",
      label: "",
      amount: "",
      type: "",
      tier: "",
    });
  });
});

describe("toRawTransaction", () => {
  test("baris sah menjadi masukan skema", () => {
    expect(toRawTransaction(valid)).toEqual({
      date: "2026-11-10",
      label: "Makan siang",
      amount: 20_000,
      type: "PENGELUARAN",
      expense_tier: "PRIMER",
    });
  });

  test("Pemasukan selalu tanpa jenis", () => {
    expect(
      toRawTransaction({ ...valid, type: "PEMASUKAN", tier: "PRIMER" })
        .expense_tier,
    ).toBeNull();
  });
});

describe("validateManualRow", () => {
  test("baris sah tanpa kesalahan", () => {
    expect(validateManualRow(valid, 1, TODAY)).toEqual({});
  });

  test("baris kosong: tanggal, nama, nominal, dan tipe", () => {
    expect(validateManualRow(emptyManualRow("k"), 3, TODAY)).toEqual({
      date: "Baris 3: Tanggal wajib diisi.",
      label: "Baris 3: Nama Transaksi wajib diisi.",
      amount: "Baris 3: Nominal harus berupa angka.",
      type: "Baris 3: Tipe harus Pemasukan atau Pengeluaran.",
    });
  });

  test.each([
    [
      { date: "2026-11-15" },
      "date",
      "Baris 2: Tanggal tidak boleh melebihi hari ini.",
    ],
    [
      { date: "2026-02-30" },
      "date",
      'Baris 2: Tanggal "2026-02-30" tidak valid. Gunakan format YYYY-MM-DD.',
    ],
    [{ label: "   " }, "label", "Baris 2: Nama Transaksi wajib diisi."],
    [
      { label: "a".repeat(101) },
      "label",
      "Baris 2: Nama Transaksi maksimal 100 karakter.",
    ],
    [{ amount: "abc" }, "amount", "Baris 2: Nominal harus berupa angka."],
    [{ amount: "-5" }, "amount", "Baris 2: Nominal harus lebih dari 0."],
    [{ amount: "0" }, "amount", "Baris 2: Nominal harus lebih dari 0."],
    [
      { amount: "1500,5" },
      "amount",
      "Baris 2: Nominal harus bilangan bulat rupiah.",
    ],
    [
      { amount: "1.000.000.000" },
      "amount",
      "Baris 2: Nominal melebihi batas 999.999.999.",
    ],
    [
      { tier: "" },
      "tier",
      "Baris 2: Jenis Pengeluaran wajib diisi (Primer, Sekunder, atau Tersier).",
    ],
  ] as const)("%p menghasilkan pesan pada %p", (patch, field, message) => {
    expect(validateManualRow({ ...valid, ...patch }, 2, TODAY)).toEqual({
      [field]: message,
    });
  });

  test("Pemasukan tanpa jenis sah", () => {
    expect(
      validateManualRow({ ...valid, type: "PEMASUKAN", tier: "" }, 1, TODAY),
    ).toEqual({});
  });

  test("tanggal sama dengan hari ini sah", () => {
    expect(validateManualRow({ ...valid, date: TODAY }, 1, TODAY)).toEqual({});
  });
});
