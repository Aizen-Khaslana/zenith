// Input simulasi (PRD 6.6). Dipakai formulir dan, nanti, simulation.save.
// Satu pelanggaran per kolom dengan pesan Lampiran B (V-15, V-17, V-18).

import { z } from "zod";

import {
  MAX_AMOUNT,
  MAX_TARGET_DAYS,
  MAX_TARGET_TITLE_LENGTH,
} from "@/lib/config/constants";
import { SCENARIO_TYPES, type ScenarioType } from "@/lib/domain/enums";
import { VALIDATION_MESSAGES } from "@/lib/messages";

export type SimulationInput = {
  title: string;
  scenarioType: ScenarioType;
  targetAmount: number;
  targetDays: number;
};

const isIntegerIn = (value: unknown, min: number, max: number) =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= min &&
  value <= max;

const scenarioTypeSchema = z.enum(SCENARIO_TYPES);

export const simulationInputSchema: z.ZodType<
  SimulationInput,
  z.ZodTypeDef,
  unknown
> = z.record(z.unknown()).transform((raw, ctx) => {
  const fail = (path: string, code: keyof typeof VALIDATION_MESSAGES) =>
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: VALIDATION_MESSAGES[code],
      params: { code },
      path: [path],
    });

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const titleOk = title.length >= 1 && title.length <= MAX_TARGET_TITLE_LENGTH;
  if (!titleOk) fail("title", "V-18");

  const scenarioType = scenarioTypeSchema.safeParse(raw.scenarioType);
  if (!scenarioType.success) {
    for (const issue of scenarioType.error.issues) {
      ctx.addIssue({ ...issue, path: ["scenarioType", ...issue.path] });
    }
  }

  const { targetAmount, targetDays } = raw;
  const amountOk = isIntegerIn(targetAmount, 1, MAX_AMOUNT);
  if (!amountOk) fail("targetAmount", "V-15");
  const daysOk = isIntegerIn(targetDays, 1, MAX_TARGET_DAYS);
  if (!daysOk) fail("targetDays", "V-17");

  if (!titleOk || !scenarioType.success || !amountOk || !daysOk) {
    return z.NEVER;
  }
  return {
    title,
    scenarioType: scenarioType.data,
    targetAmount: targetAmount as number,
    targetDays: targetDays as number,
  };
});
