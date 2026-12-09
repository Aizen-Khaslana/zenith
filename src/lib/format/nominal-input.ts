// Logika masukan nominal Rupiah berpemisah ribuan (KD-5, dipakai ulang KD-23).
// Fungsi murni tanpa React: nilai keluar berupa bilangan bulat biasa, tampilan
// masuk berupa angka bertitik, misalnya 3000000 dan "3.000.000".

import { NOMINAL_INPUT_MAX_DIGITS } from "@/lib/config/display";

const SEPARATOR = ".";
const DIGIT_GROUP = /\B(?=(\d{3})+(?!\d))/g;
// Desimal gaya Indonesia di ujung teks tempelan, misalnya "Rp3.000.000,00".
const TRAILING_DECIMAL = /,\d{1,2}$/;

/** "3000000" menjadi "3.000.000". Teks kosong tetap kosong. */
export function formatNominalDigits(digits: string): string {
  return digits.replace(DIGIT_GROUP, SEPARATOR);
}

/** Nilai angka menjadi teks tampilan. null menjadi teks kosong. */
export function formatNominalValue(value: number | null): string {
  if (value === null || !Number.isSafeInteger(value) || value < 0) return "";
  return formatNominalDigits(String(value));
}

/** Teks digit menjadi nilai. Kosong menjadi null. */
export function digitsToValue(digits: string): number | null {
  return digits === "" ? null : Number(digits);
}

export type NominalEdit = {
  /** Teks di kotak setelah peramban menerapkan ketikan atau tempelan. */
  raw: string;
  /** Posisi kursor pada raw. */
  caret: number;
  /** Teks tampilan sebelum ketikan. */
  previous: string;
  /** Arah hapus dari InputEvent.inputType, bila ketikan berupa hapus. */
  deleteDirection?: "backward" | "forward";
};

export type NominalEditResult = {
  digits: string;
  display: string;
  /** Posisi kursor pada display. */
  caret: number;
};

function countDigits(text: string): number {
  let n = 0;
  for (const ch of text) if (ch >= "0" && ch <= "9") n++;
  return n;
}

function onlyDigits(text: string): string {
  return text.replace(/\D/g, "");
}

/** Posisi di display tepat setelah digit ke-n (n = 0 berarti awal teks). */
export function caretAfterDigits(display: string, n: number): number {
  if (n <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < display.length; i++) {
    const ch = display[i]!;
    if (ch >= "0" && ch <= "9") {
      seen++;
      if (seen === n) return i + 1;
    }
  }
  return display.length;
}

/**
 * Menerapkan satu perubahan teks. Huruf dan simbol diabaikan, "Rp" dan pemisah
 * pada teks tempelan dibuang, desimal ",00" di ujung dibuang, nol di depan
 * dihapus. Mengembalikan null bila hasilnya melebihi batas digit; pemanggil
 * mempertahankan nilai lama.
 */
export function applyNominalEdit(edit: NominalEdit): NominalEditResult | null {
  let raw = edit.raw;
  let caret = Math.min(Math.max(0, edit.caret), raw.length);
  const decimal = TRAILING_DECIMAL.exec(raw);
  if (decimal) {
    raw = raw.slice(0, decimal.index);
    caret = Math.min(caret, raw.length);
  }

  let digits = onlyDigits(raw);
  let digitsBefore = countDigits(raw.slice(0, caret));

  // Menghapus titik pemisah tidak mengubah digit: hapus digit di sebelahnya
  // agar tombol hapus tetap terasa bekerja.
  const previousDigits = onlyDigits(edit.previous);
  if (
    edit.deleteDirection &&
    digits === previousDigits &&
    raw.length < edit.previous.length
  ) {
    if (edit.deleteDirection === "backward" && digitsBefore > 0) {
      digits = digits.slice(0, digitsBefore - 1) + digits.slice(digitsBefore);
      digitsBefore -= 1;
    } else if (
      edit.deleteDirection === "forward" &&
      digitsBefore < digits.length
    ) {
      digits = digits.slice(0, digitsBefore) + digits.slice(digitsBefore + 1);
    }
  }

  const trimmed = digits.replace(/^0+(?=\d)/, "");
  digitsBefore = Math.max(0, digitsBefore - (digits.length - trimmed.length));
  digits = trimmed;

  if (digits.length > NOMINAL_INPUT_MAX_DIGITS) return null;

  const display = formatNominalDigits(digits);
  return {
    digits,
    display,
    caret: caretAfterDigits(display, Math.min(digitsBefore, digits.length)),
  };
}
