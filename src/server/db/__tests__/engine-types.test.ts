// Kecocokan tipe engine dan enum domain dengan skema Drizzle (WP-03 T3).
// Bagian tipe diperiksa tsc lewat `bun run check`. Bagian runtime diperiksa
// bun test. Tes berada di sini agar src/lib/engine tidak mengimpor Drizzle.

import { describe, expect, test } from "bun:test";

import {
  EXPENSE_TIERS,
  FILE_TYPES,
  HEALTH_STATUSES,
  REGRESSION_STATUSES,
  RUNWAY_STATUSES,
  SCENARIO_TYPES,
  TRANSACTION_TYPES,
  type ExpenseTier,
  type FileType,
  type HealthStatus,
  type RegressionStatus,
  type RunwayStatus,
  type ScenarioType,
  type TransactionType,
} from "@/lib/domain/enums";
import type {
  BatchAnalytics,
  BatchDerived,
  EngineInput,
  EngineResult,
  EngineTransaction,
} from "@/lib/engine/types";
import type { DatasetPayload, TransactionInput } from "@/lib/schemas/dataset";
import { D01_OPENING_BALANCE, D01_TRANSACTIONS } from "@/lib/sample/d01";

import {
  batchAnalytics,
  importBatches,
  simulations,
  transactions,
} from "../schema";

// Kesamaan tipe persis: gagal bila ada kolom kurang, lebih, atau beda tipe.
type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;
type Expect<T extends true> = T;

type AnalyticsRow = typeof batchAnalytics.$inferSelect;
type ImportBatchRow = typeof importBatches.$inferSelect;
type TransactionRow = typeof transactions.$inferSelect;
type SimulationRow = typeof simulations.$inferSelect;

// Kolom import_batches yang bukan hasil perhitungan engine: identitas,
// masukan pengguna, engine_version (diisi server dari ENGINE_VERSION, K-74),
// dan waktu pembuatan.
type ImportBatchNonDerived =
  | "id"
  | "directoryId"
  | "fileName"
  | "fileType"
  | "openingBalance"
  | "engineVersion"
  | "createdAt";

export type TypeChecks = [
  // Seluruh kolom batch_analytics kecuali kunci batch_id.
  Expect<Equal<BatchAnalytics, Omit<AnalyticsRow, "batchId">>>,
  // Kolom turunan import_batches yang dihitung dari transaksi.
  Expect<Equal<BatchDerived, Omit<ImportBatchRow, ImportBatchNonDerived>>>,
  // Hasil engine menutup keduanya.
  Expect<Equal<EngineResult, BatchAnalytics & BatchDerived>>,
  // Enum domain sama dengan enum kolom Drizzle.
  Expect<Equal<HealthStatus, AnalyticsRow["healthStatus"]>>,
  Expect<Equal<RunwayStatus, AnalyticsRow["runwayStatus"]>>,
  Expect<Equal<RegressionStatus, AnalyticsRow["regressionStatus"]>>,
  Expect<Equal<TransactionType, TransactionRow["type"]>>,
  Expect<Equal<ExpenseTier | null, TransactionRow["expenseTier"]>>,
  Expect<Equal<FileType, ImportBatchRow["fileType"]>>,
  Expect<Equal<ScenarioType, SimulationRow["scenarioType"]>>,
  // Keluaran skema Zod dapat langsung menjadi masukan engine.
  Expect<TransactionInput extends EngineTransaction ? true : false>,
  Expect<
    DatasetPayload["transactions"] extends EngineInput["transactions"]
      ? true
      : false
  >,
];

describe("enum domain sama dengan enum kolom Drizzle", () => {
  test.each([
    ["health_status", HEALTH_STATUSES, batchAnalytics.healthStatus.enumValues],
    ["runway_status", RUNWAY_STATUSES, batchAnalytics.runwayStatus.enumValues],
    [
      "regression_status",
      REGRESSION_STATUSES,
      batchAnalytics.regressionStatus.enumValues,
    ],
    ["type", TRANSACTION_TYPES, transactions.type.enumValues],
    ["expense_tier", EXPENSE_TIERS, transactions.expenseTier.enumValues],
    ["file_type", FILE_TYPES, importBatches.fileType.enumValues],
    ["scenario_type", SCENARIO_TYPES, simulations.scenarioType.enumValues],
  ] as const)("%s", (_column, domain, drizzle) => {
    expect([...domain]).toEqual([...drizzle]);
  });
});

describe("data contoh dapat menjadi masukan engine", () => {
  test("D-01 memenuhi EngineInput", () => {
    const input: EngineInput = {
      openingBalance: D01_OPENING_BALANCE,
      transactions: D01_TRANSACTIONS,
    };
    expect(input.transactions).toHaveLength(28);
  });
});
