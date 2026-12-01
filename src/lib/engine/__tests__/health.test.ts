import { describe, expect, test } from "bun:test";

import { computeHealth } from "../health";

describe("computeHealth (3 level & Saldo Sekarat)", () => {
  test("HEALTHY saat NCF >= 20% dan saldo di luar zona sekarat & rawan", () => {
    const r = computeHealth({
      openingBalance: 200_000,
      totalIncome: 1_750_000,
      totalExpense: 1_337_000,
      expensePrimer: 463_000,
      expenseSekunder: 215_000,
      expenseTersier: 659_000,
      currentBalance: 613_000,
      runwayDays: 6.4,
    });
    expect(r.healthStatus).toBe("HEALTHY");
    expect(r.isSaldoSekarat).toBe(false);
    expect(r.sekaratReason).toBeNull();
    expect(r.ncfRatio).toBeCloseTo(413_000 / 1_750_000, 6);
  });

  test("CAUTION saat NCF antara 0% dan < 20% dan saldo aman", () => {
    const r = computeHealth({
      openingBalance: 500_000,
      totalIncome: 1_000_000,
      totalExpense: 900_000,
      expensePrimer: 500_000,
      expenseSekunder: 200_000,
      expenseTersier: 200_000,
      currentBalance: 600_000,
      runwayDays: 10,
    });
    expect(r.healthStatus).toBe("CAUTION");
    expect(r.isSaldoSekarat).toBe(false);
  });

  test("CAUTION saat NCF >= 20% tetapi saldo di antara 10% dan 20% total dana", () => {
    // totalPool = 1_000_000 -> sekarat <= 100_000, rawan <= 200_000
    const r = computeHealth({
      openingBalance: 0,
      totalIncome: 1_000_000,
      totalExpense: 850_000,
      expensePrimer: 850_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 150_000,
      runwayDays: 5,
    });
    expect(r.healthStatus).toBe("CAUTION");
    expect(r.isSaldoSekarat).toBe(false);
  });

  test("CRITICAL saat NCF < 0", () => {
    const r = computeHealth({
      openingBalance: 1_000_000,
      totalIncome: 500_000,
      totalExpense: 700_000,
      expensePrimer: 700_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 800_000,
      runwayDays: 15,
    });
    expect(r.healthStatus).toBe("CRITICAL");
  });

  test("CRITICAL + Saldo Sekarat saat saldo <= 10% total dana", () => {
    const r = computeHealth({
      openingBalance: 0,
      totalIncome: 1_000_000,
      totalExpense: 950_000,
      expensePrimer: 950_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 50_000,
      runwayDays: 5,
    });
    expect(r.healthStatus).toBe("CRITICAL");
    expect(r.isSaldoSekarat).toBe(true);
    expect(r.sekaratReason).toContain("10%");
  });

  test("CRITICAL + Saldo Sekarat saat runway <= 3 hari", () => {
    const r = computeHealth({
      openingBalance: 0,
      totalIncome: 1_000_000,
      totalExpense: 750_000,
      expensePrimer: 750_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 250_000,
      runwayDays: 2.5,
    });
    expect(r.healthStatus).toBe("CRITICAL");
    expect(r.isSaldoSekarat).toBe(true);
    expect(r.sekaratReason).toContain("3 hari");
  });

  test("CRITICAL saat I_total = 0 dan ada pengeluaran", () => {
    const r = computeHealth({
      openingBalance: 1_000_000,
      totalIncome: 0,
      totalExpense: 200_000,
      expensePrimer: 200_000,
      expenseSekunder: 0,
      expenseTersier: 0,
      currentBalance: 800_000,
      runwayDays: 20,
    });
    expect(r.ncfRatio).toBeNull();
    expect(r.healthStatus).toBe("CRITICAL");
  });
});
