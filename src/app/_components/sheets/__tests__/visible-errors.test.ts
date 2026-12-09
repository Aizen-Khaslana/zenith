// Sesi B1.5 bagian B dan C: teks kartu Parameter kesehatan dan kapan galat
// editor Sheets ditampilkan.
import { describe, expect, test } from "bun:test";

import { HEALTHY_RATIO_PERCENT } from "@/lib/config/constants";

import {
  cellId,
  editorSnapshot,
  firstInvalidCell,
  HEALTH_PARAMETER_ORDER,
  HEALTH_PARAMETER_TEXT,
  isFieldErrorVisible,
  rowsBadge,
  touchKey,
  visibleErrors,
  wholeRowKey,
  type RowFieldErrors,
} from "../sheets-notes";

// Baris awal kosong: nama dan nominal belum diisi.
const EMPTY: RowFieldErrors = {
  id: "r1",
  fields: new Set(["label", "amount"]),
};
const VALID: RowFieldErrors = { id: "r2", fields: new Set() };
const BAD_DATE: RowFieldErrors = { id: "r3", fields: new Set(["date"]) };

const none = new Set<string>();

describe("visibleErrors (B1.5)", () => {
  test("keadaan awal: tidak ada galat terlihat", () => {
    expect(visibleErrors([EMPTY, VALID, BAD_DATE], none, false).size).toBe(0);
  });

  test("blur satu sel hanya menampilkan sel itu", () => {
    const touched = new Set([touchKey("r1", "label")]);
    const v = visibleErrors([EMPTY, BAD_DATE], touched, false);
    expect([...v.keys()]).toEqual(["r1"]);
    expect([...v.get("r1")!]).toEqual(["label"]);
  });

  test("blur sel yang valid tidak menampilkan galat sel lain di baris itu", () => {
    const touched = new Set([touchKey("r1", "date")]);
    expect(visibleErrors([EMPTY], touched, false).size).toBe(0);
  });

  test("simpan menampilkan semua galat", () => {
    const v = visibleErrors([EMPTY, VALID, BAD_DATE], none, true);
    expect([...v.keys()]).toEqual(["r1", "r3"]);
    expect([...v.get("r1")!].sort()).toEqual(["amount", "label"]);
  });

  test("simpan lewat touched: baris kosong yang ditambah sesudahnya netral", () => {
    // Editor mencatat simpan dengan menandai semua baris yang ada saat itu.
    const touched = new Set([wholeRowKey("r1"), wholeRowKey("r3")]);
    const NEW_EMPTY: RowFieldErrors = {
      id: "r4",
      fields: new Set(["label", "amount"]),
    };
    const v = visibleErrors([EMPTY, BAD_DATE, NEW_EMPTY], touched, false);
    expect([...v.keys()]).toEqual(["r1", "r3"]);
  });

  test("baris unggahan atau dari database langsung terlihat", () => {
    const touched = new Set([wholeRowKey("r3"), wholeRowKey("r2")]);
    const v = visibleErrors([EMPTY, VALID, BAD_DATE], touched, false);
    expect([...v.keys()]).toEqual(["r3"]);
  });

  test("galat hilang begitu nilai menjadi valid", () => {
    const touched = new Set([
      touchKey("r1", "label"),
      touchKey("r1", "amount"),
    ]);
    expect(visibleErrors([EMPTY], touched, false).size).toBe(1);
    const fixed: RowFieldErrors = { id: "r1", fields: new Set() };
    expect(visibleErrors([fixed], touched, false).size).toBe(0);
    const half: RowFieldErrors = { id: "r1", fields: new Set(["amount"]) };
    expect([...visibleErrors([half], touched, false).get("r1")!]).toEqual([
      "amount",
    ]);
  });
});

describe("rowsBadge (B1.5)", () => {
  test("semua valid: hijau dengan jumlah baris", () => {
    expect(rowsBadge(4, 0, 0)).toEqual({ kind: "valid", count: 4 });
  });

  test("ada baris tidak valid tetapi belum terlihat: netral", () => {
    const v = visibleErrors([EMPTY], none, false);
    expect(rowsBadge(1, 1, v.size)).toEqual({ kind: "neutral" });
  });

  test("galat terlihat: merah dengan jumlah baris bergalat terlihat", () => {
    const touched = new Set([touchKey("r1", "label")]);
    const v = visibleErrors([EMPTY, VALID, BAD_DATE], touched, false);
    expect(rowsBadge(3, 2, v.size)).toEqual({ kind: "error", count: 1 });
    const all = visibleErrors([EMPTY, VALID, BAD_DATE], none, true);
    expect(rowsBadge(3, 2, all.size)).toEqual({ kind: "error", count: 2 });
  });
});

describe("kolom di luar tabel (B1.5)", () => {
  test("nama direktori dan saldo awal mengikuti aturan yang sama", () => {
    expect(isFieldErrorVisible("directory-name", true, none, false)).toBe(
      false,
    );
    expect(
      isFieldErrorVisible(
        "directory-name",
        true,
        new Set(["directory-name"]),
        false,
      ),
    ).toBe(true);
    expect(isFieldErrorVisible("opening-balance", true, none, true)).toBe(true);
    // Saldo awal bawaan 0 valid: tidak ada galat walau sudah disentuh.
    expect(
      isFieldErrorVisible(
        "opening-balance",
        false,
        new Set(["opening-balance"]),
        true,
      ),
    ).toBe(false);
  });
});

describe("fokus galat pertama (B1.5)", () => {
  test("urutan baris lalu kolom", () => {
    expect(firstInvalidCell([VALID, EMPTY, BAD_DATE])).toEqual({
      rowId: "r1",
      field: "label",
    });
    expect(firstInvalidCell([VALID])).toBeNull();
    expect(cellId("r1", "label")).toBe("row-r1-label");
  });
});

describe("beforeunload (K32)", () => {
  test("baris kosong awal yang dibuat ulang tidak dianggap perubahan", () => {
    const row = (id: string) => ({
      id,
      date: "2026-12-10",
      label: "",
      amount: "",
      type: "PENGELUARAN",
      expense_tier: "PRIMER",
      income_source: "",
    });
    const snap = (id: string) =>
      editorSnapshot({
        name: "",
        theme: "default",
        openingBalance: 0,
        rows: [row(id)],
      });
    expect(snap("a")).toBe(snap("b"));
  });
});

describe("teks kartu Parameter kesehatan (B1.5)", () => {
  test("urutan dan kalimat", () => {
    expect(HEALTH_PARAMETER_ORDER).toEqual(["HEALTHY", "CAUTION", "CRITICAL"]);
    expect(HEALTH_PARAMETER_TEXT).toEqual({
      HEALTHY: `Surplus minimal ${HEALTHY_RATIO_PERCENT}% dari pemasukan`,
      CAUTION: `Surplus 0% sampai di bawah ${HEALTHY_RATIO_PERCENT}% dari pemasukan`,
      CRITICAL: "Defisit, pengeluaran melebihi pemasukan",
    });
    expect(HEALTHY_RATIO_PERCENT).toBe(20);
  });

  test("tanpa tanda hubung panjang", () => {
    for (const t of Object.values(HEALTH_PARAMETER_TEXT)) {
      expect(t).not.toMatch(/[\u2013\u2014]/);
    }
  });
});
