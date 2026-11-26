import { describe, expect, test } from "bun:test";

import { SHORT_PERIOD_DAYS, STALE_DAYS } from "@/lib/config/constants";
import { addDays } from "@/lib/date/calendar";

import { fixture } from "../__fixtures__/fixtures";
import { computeBasics } from "../basics";
import { basicWarnings } from "../warnings";

// PRD 7.5: W-01 dan W-02 dievaluasi saat dibaca dengan tanggal hari ini
// sebagai parameter (jam tetap, Aturan 3 butir 11).

const D_MAX = "2026-11-14";
const LONG_PERIOD = SHORT_PERIOD_DAYS; // tidak memicu W-02

describe("W-01: D_max lebih dari 14 hari sebelum hari ini", () => {
  test("selisih 14 hari: tidak muncul", () => {
    const today = addDays(D_MAX, STALE_DAYS);
    expect(today).toBe("2026-11-28");
    expect(
      basicWarnings({ periodEnd: D_MAX, dayCount: LONG_PERIOD, today }),
    ).toEqual([]);
  });

  test("selisih 15 hari: muncul dengan tanggal D_max", () => {
    const today = addDays(D_MAX, STALE_DAYS + 1);
    expect(today).toBe("2026-11-29");
    expect(
      basicWarnings({ periodEnd: D_MAX, dayCount: LONG_PERIOD, today }),
    ).toEqual([{ code: "W-01", dMax: D_MAX }]);
  });

  test("hari ini sama dengan D_max: tidak muncul", () => {
    expect(
      basicWarnings({ periodEnd: D_MAX, dayCount: LONG_PERIOD, today: D_MAX }),
    ).toEqual([]);
  });

  test("melintasi pergantian tahun dihitung dengan kalender", () => {
    expect(
      basicWarnings({
        periodEnd: "2026-12-20",
        dayCount: LONG_PERIOD,
        today: "2027-01-04", // 15 hari
      }),
    ).toEqual([{ code: "W-01", dMax: "2026-12-20" }]);
    expect(
      basicWarnings({
        periodEnd: "2026-12-20",
        dayCount: LONG_PERIOD,
        today: "2027-01-03", // 14 hari
      }),
    ).toEqual([]);
  });
});

describe("W-02: N_hari kurang dari 28", () => {
  test("N_hari 27: muncul", () => {
    expect(
      basicWarnings({ periodEnd: D_MAX, dayCount: 27, today: D_MAX }),
    ).toEqual([{ code: "W-02", dayCount: 27 }]);
  });

  test("N_hari 28: tidak muncul", () => {
    expect(
      basicWarnings({ periodEnd: D_MAX, dayCount: 28, today: D_MAX }),
    ).toEqual([]);
  });

  test("N_hari 1: muncul", () => {
    expect(
      basicWarnings({ periodEnd: D_MAX, dayCount: 1, today: D_MAX }),
    ).toEqual([{ code: "W-02", dayCount: 1 }]);
  });
});

describe("gabungan dengan hasil engine", () => {
  const d01 = computeBasics({
    openingBalance: fixture("D-01").openingBalance,
    transactions: fixture("D-01").transactions,
  });

  test("D-01 pada jam fixture (2026-11-14): hanya W-02 dengan 14 hari", () => {
    expect(basicWarnings({ ...d01, today: fixture("D-01").today })).toEqual([
      { code: "W-02", dayCount: 14 },
    ]);
  });

  test("D-01 pada 2026-11-29: W-01 lalu W-02", () => {
    expect(basicWarnings({ ...d01, today: "2026-11-29" })).toEqual([
      { code: "W-01", dMax: "2026-11-14" },
      { code: "W-02", dayCount: 14 },
    ]);
  });

  test("hasil hanya bergantung pada parameter, bukan jam sistem", () => {
    const a = basicWarnings({ ...d01, today: "2026-11-29" });
    const b = basicWarnings({ ...d01, today: "2026-11-29" });
    expect(a).toEqual(b);
    expect(basicWarnings({ ...d01, today: "2026-11-28" })).toEqual([
      { code: "W-02", dayCount: 14 },
    ]);
  });
});

describe("masukan tidak sah", () => {
  test("tanggal hari ini tidak valid ditolak", () => {
    expect(() =>
      basicWarnings({ periodEnd: D_MAX, dayCount: 14, today: "2026-02-30" }),
    ).toThrow(RangeError);
  });

  test("periodEnd tidak valid ditolak", () => {
    expect(() =>
      basicWarnings({ periodEnd: "14/11/2026", dayCount: 14, today: D_MAX }),
    ).toThrow(RangeError);
  });
});
