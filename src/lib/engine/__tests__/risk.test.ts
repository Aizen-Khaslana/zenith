import { describe, expect, test } from "bun:test";

import { RISK_HIGH_RUNWAY_DAYS } from "@/lib/config/constants";

import { computeRiskLevel } from "../risk";

const base = {
  runwayStatus: "NORMAL" as const,
  runwayDays: 40,
  currentBalance: 500_000,
  remainingDays: 20,
};

describe("computeRiskLevel (K15)", () => {
  test("saldo habis selalu TINGGI", () => {
    expect(
      computeRiskLevel({
        ...base,
        runwayStatus: "HABIS",
        runwayDays: 0,
        currentBalance: 0,
      }),
    ).toBe("TINGGI");
    expect(computeRiskLevel({ ...base, currentBalance: -1 })).toBe("TINGGI");
  });

  test("runway di bawah ambang TINGGI, tepat di ambang tidak", () => {
    expect(
      computeRiskLevel({
        ...base,
        runwayDays: RISK_HIGH_RUNWAY_DAYS - 0.1,
        remainingDays: 3,
      }),
    ).toBe("TINGGI");
    expect(
      computeRiskLevel({
        ...base,
        runwayDays: RISK_HIGH_RUNWAY_DAYS,
        remainingDays: 3,
      }),
    ).toBe("RENDAH");
  });

  test("runway kurang dari sisa hari bulan berjalan SEDANG", () => {
    expect(
      computeRiskLevel({ ...base, runwayDays: 12, remainingDays: 20 }),
    ).toBe("SEDANG");
    expect(
      computeRiskLevel({ ...base, runwayDays: 20, remainingDays: 20 }),
    ).toBe("RENDAH");
  });

  test("runway tidak terhingga RENDAH", () => {
    expect(
      computeRiskLevel({
        ...base,
        runwayStatus: "TIDAK_TERHINGGA",
        runwayDays: null,
      }),
    ).toBe("RENDAH");
  });
});
