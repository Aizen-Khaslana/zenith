import { describe, expect, test } from "bun:test";

import { NOMINAL_INPUT_MAX_DIGITS } from "@/lib/config/display";

import {
  applyNominalEdit,
  caretAfterDigits,
  digitsToValue,
  formatNominalDigits,
  formatNominalValue,
} from "../nominal-input";

// KD-5: nilai keluar angka biasa, tampilan masuk berpemisah titik.
describe("format tampilan nominal", () => {
  test("angka diberi pemisah ribuan", () => {
    expect(formatNominalDigits("3000000")).toBe("3.000.000");
    expect(formatNominalDigits("999")).toBe("999");
    expect(formatNominalDigits("")).toBe("");
    expect(formatNominalValue(1500)).toBe("1.500");
  });

  test("kosong dan nol", () => {
    expect(formatNominalValue(null)).toBe("");
    expect(formatNominalValue(0)).toBe("0");
    expect(digitsToValue("")).toBeNull();
    expect(digitsToValue("0")).toBe(0);
  });

  test("nilai tidak sah tidak ditampilkan", () => {
    expect(formatNominalValue(-5)).toBe("");
    expect(formatNominalValue(1.5)).toBe("");
  });
});

describe("applyNominalEdit", () => {
  test("mengetik di ujung memformat ulang dan kursor tetap di ujung", () => {
    const r = applyNominalEdit({ raw: "3.0000", caret: 6, previous: "3.000" });
    expect(r).toEqual({ digits: "30000", display: "30.000", caret: 6 });
  });

  test("mengetik di tengah angka mempertahankan posisi kursor", () => {
    // "1.500" lalu ketik 2 setelah angka 1: "12.500" -> "12.500", kursor setelah 2.
    const r = applyNominalEdit({ raw: "12.500", caret: 2, previous: "1.500" });
    expect(r?.display).toBe("12.500");
    expect(r?.caret).toBe(2);
    // "100.000" lalu ketik 5 setelah digit pertama: "1500.000" -> "1.500.000".
    const s = applyNominalEdit({
      raw: "1500.000",
      caret: 2,
      previous: "100.000",
    });
    expect(s?.display).toBe("1.500.000");
    expect(s?.caret).toBe(3);
  });

  test("huruf ditolak dan kursor tidak bergeser", () => {
    const r = applyNominalEdit({ raw: "1.5a00", caret: 4, previous: "1.500" });
    expect(r).toEqual({ digits: "1500", display: "1.500", caret: 3 });
  });

  test("teks tempelan dengan Rp, pemisah, dan desimal", () => {
    expect(
      applyNominalEdit({ raw: "Rp3.000.000", caret: 11, previous: "" })?.digits,
    ).toBe("3000000");
    expect(
      applyNominalEdit({ raw: "Rp 3.000.000,00", caret: 15, previous: "" })
        ?.digits,
    ).toBe("3000000");
    expect(
      applyNominalEdit({ raw: "IDR 2,500,000", caret: 13, previous: "" })
        ?.digits,
    ).toBe("2500000");
  });

  test("menghapus semua isi menghasilkan kosong", () => {
    expect(applyNominalEdit({ raw: "", caret: 0, previous: "5" })).toEqual({
      digits: "",
      display: "",
      caret: 0,
    });
  });

  test("nol di depan dihapus, nol tunggal tetap", () => {
    expect(
      applyNominalEdit({ raw: "0", caret: 1, previous: "" })?.display,
    ).toBe("0");
    const r = applyNominalEdit({ raw: "05", caret: 2, previous: "0" });
    expect(r?.display).toBe("5");
    expect(r?.caret).toBe(1);
  });

  test("backspace pada titik pemisah menghapus digit sebelumnya", () => {
    // "12.500" dengan kursor setelah titik (posisi 3), lalu backspace.
    const r = applyNominalEdit({
      raw: "12500",
      caret: 2,
      previous: "12.500",
      deleteDirection: "backward",
    });
    expect(r).toEqual({ digits: "1500", display: "1.500", caret: 1 });
  });

  test("delete pada titik pemisah menghapus digit sesudahnya", () => {
    const r = applyNominalEdit({
      raw: "1500.000",
      caret: 1,
      previous: "1.500.000",
      deleteDirection: "forward",
    });
    expect(r?.digits).toBe("100000");
    expect(r?.display).toBe("100.000");
    expect(r?.caret).toBe(1);
  });

  test("nilai sangat besar melebihi batas digit ditolak", () => {
    const max = "9".repeat(NOMINAL_INPUT_MAX_DIGITS);
    expect(NOMINAL_INPUT_MAX_DIGITS).toBe(10);
    expect(
      applyNominalEdit({ raw: max, caret: max.length, previous: "" })?.digits,
    ).toBe(max);
    expect(
      applyNominalEdit({
        raw: `${max}9`,
        caret: max.length + 1,
        previous: formatNominalDigits(max),
      }),
    ).toBeNull();
    expect(
      applyNominalEdit({
        raw: "12345678901234567890",
        caret: 20,
        previous: "",
      }),
    ).toBeNull();
  });
});

describe("caretAfterDigits", () => {
  test("posisi setelah digit ke-n melewati titik", () => {
    expect(caretAfterDigits("1.500.000", 0)).toBe(0);
    expect(caretAfterDigits("1.500.000", 1)).toBe(1);
    expect(caretAfterDigits("1.500.000", 2)).toBe(3);
    expect(caretAfterDigits("1.500.000", 7)).toBe(9);
    expect(caretAfterDigits("1.500.000", 99)).toBe(9);
  });
});

describe("nilai miliaran (B2.1 T6)", () => {
  test("kotak isian menerima 3 miliar tanpa terpotong", () => {
    const r = applyNominalEdit({
      raw: "3000000000",
      caret: 10,
      previous: "300.000.000",
    });
    expect(r?.display).toBe("3.000.000.000");
    expect(digitsToValue(r!.digits)).toBe(3_000_000_000);
  });
});
