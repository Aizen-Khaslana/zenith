import { describe, expect, test } from "bun:test";

import {
  formatDateRange,
  formatLongDate,
  formatMonthYear,
  formatCompactDate,
  formatShortDate,
} from "../date";

// K-70: {D_max} pada W-01 ditampilkan seperti "14 November 2026",
// dihitung dari teks YYYY-MM-DD tanpa zona waktu perangkat.
describe("formatLongDate", () => {
  test.each([
    ["2026-01-05", "5 Januari 2026"],
    ["2026-02-28", "28 Februari 2026"],
    ["2026-03-01", "1 Maret 2026"],
    ["2026-04-30", "30 April 2026"],
    ["2026-05-01", "1 Mei 2026"],
    ["2026-06-15", "15 Juni 2026"],
    ["2026-07-17", "17 Juli 2026"],
    ["2026-08-17", "17 Agustus 2026"],
    ["2026-09-09", "9 September 2026"],
    ["2026-10-31", "31 Oktober 2026"],
    ["2026-11-14", "14 November 2026"],
    ["2026-12-05", "5 Desember 2026"],
    ["2028-02-29", "29 Februari 2028"],
  ])("memformat %p menjadi %p", (value, expected) => {
    expect(formatLongDate(value)).toBe(expected);
  });

  test("hasil sama pada zona waktu proses mana pun", () => {
    const original = process.env.TZ;
    try {
      for (const tz of ["UTC", "America/Los_Angeles", "Pacific/Kiritimati"]) {
        process.env.TZ = tz;
        expect(formatLongDate("2026-11-01")).toBe("1 November 2026");
      }
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });

  test.each(["2026-02-30", "14/11/2026", ""])("menolak %p", (value) => {
    expect(() => formatLongDate(value)).toThrow(RangeError);
  });
});

// Label sumbu grafik, contoh "1 Nov".
describe("formatShortDate", () => {
  test.each([
    ["2026-11-01", "1 Nov"],
    ["2026-11-19", "19 Nov"],
    ["2026-12-05", "5 Des"],
    ["2026-01-31", "31 Jan"],
    ["2026-05-02", "2 Mei"],
    ["2026-08-17", "17 Agu"],
    ["2026-10-10", "10 Okt"],
  ])("memformat %p menjadi %p", (value, expected) => {
    expect(formatShortDate(value)).toBe(expected);
  });

  test("menolak tanggal tidak valid", () => {
    expect(() => formatShortDate("2026-11-31")).toThrow(RangeError);
  });
});

// PRD 5.8: rentang ditulis "1 sampai 14 November 2026", tanpa tanda hubung.
describe("formatDateRange", () => {
  test.each([
    ["2026-11-01", "2026-11-14", "1 sampai 14 November 2026"],
    ["2026-11-17", "2026-11-30", "17 sampai 30 November 2026"],
    ["2026-11-17", "2026-12-05", "17 November sampai 5 Desember 2026"],
    ["2026-12-20", "2027-01-04", "20 Desember 2026 sampai 4 Januari 2027"],
    ["2026-11-10", "2026-11-10", "10 November 2026"],
  ])("%p sampai %p menjadi %p", (start, end, expected) => {
    expect(formatDateRange(start, end)).toBe(expected);
  });

  test("menolak akhir sebelum awal", () => {
    expect(() => formatDateRange("2026-11-14", "2026-11-01")).toThrow(
      RangeError,
    );
  });
});

describe("formatMonthYear (KD-11)", () => {
  test("bulan rekap menjadi nama bulan dan tahun", () => {
    expect(formatMonthYear("2026-11")).toBe("November 2026");
    expect(formatMonthYear("2027-01")).toBe("Januari 2027");
  });

  test("format salah ditolak", () => {
    expect(() => formatMonthYear("2026-13")).toThrow(RangeError);
    expect(() => formatMonthYear("2026-11-01")).toThrow(RangeError);
    expect(() => formatMonthYear("")).toThrow(RangeError);
  });
});

describe("formatCompactDate (KD-22)", () => {
  test("tanggal sah menjadi hari, bulan singkat, dan tahun", () => {
    expect(formatCompactDate("2026-11-01")).toBe("1 Nov 2026");
    expect(formatCompactDate("2026-12-09")).toBe("9 Des 2026");
    expect(formatCompactDate("2024-02-29")).toBe("29 Feb 2024");
  });

  test("teks kosong atau tanggal tidak sah menjadi null", () => {
    expect(formatCompactDate("")).toBeNull();
    expect(formatCompactDate("2026-02-30")).toBeNull();
    expect(formatCompactDate("11/01/2026")).toBeNull();
  });
});
