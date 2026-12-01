// Fixture simulator PRD Lampiran D (S-01 sampai S-09). Dataset dasar memakai
// fixture engine T4; status kesehatan dari Lampiran D (engine status: WP-05).

import type { HealthStatus } from "@/lib/domain/enums";

export type SimulatorFixture = {
  code: string;
  /** Kode fixture engine untuk masukan dasar. */
  base: "D-01" | "D-02" | "D-15";
  healthStatus: HealthStatus;
  targetAmount: number;
  targetDays: number;
};

export const SIMULATOR_FIXTURES: readonly SimulatorFixture[] = [
  {
    code: "S-01",
    base: "D-01",
    healthStatus: "HEALTHY",
    targetAmount: 500_000,
    targetDays: 60,
  },
  {
    code: "S-02",
    base: "D-01",
    healthStatus: "HEALTHY",
    targetAmount: 2_000_000,
    targetDays: 60,
  },
  {
    code: "S-03",
    base: "D-01",
    healthStatus: "HEALTHY",
    targetAmount: 3_000_000,
    targetDays: 60,
  },
  {
    code: "S-04",
    base: "D-01",
    healthStatus: "HEALTHY",
    targetAmount: 12_000_000,
    targetDays: 60,
  },
  {
    code: "S-05",
    base: "D-01",
    healthStatus: "HEALTHY",
    targetAmount: 1_355_500,
    targetDays: 14,
  },
  {
    code: "S-06",
    base: "D-01",
    healthStatus: "HEALTHY",
    targetAmount: 1_355_501,
    targetDays: 14,
  },
  {
    code: "S-07",
    base: "D-02",
    healthStatus: "CRITICAL",
    targetAmount: 1_000_000,
    targetDays: 60,
  },
  {
    code: "S-08",
    base: "D-15",
    healthStatus: "HEALTHY",
    targetAmount: 700_000,
    targetDays: 10,
  },
  {
    code: "S-09",
    base: "D-15",
    healthStatus: "HEALTHY",
    targetAmount: 700_001,
    targetDays: 10,
  },
];
