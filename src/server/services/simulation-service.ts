// Service simulasi skenario (upsert simulations 1:1 per batch).
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";

import { computeReverseSimulation } from "@/lib/engine/reverse-simulation";
import { simulationInputSchema } from "@/lib/schemas/simulation";
import { getOwnedDirectory } from "@/server/api/ownership";
import type { Db } from "@/server/db/client";
import { batchAnalytics, importBatches, simulations } from "@/server/db/schema";

export async function saveSimulationForDirectory(
  db: Db,
  userId: string,
  directoryId: string,
  rawInput: unknown,
) {
  await getOwnedDirectory(db, userId, directoryId);
  const parsed = simulationInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: parsed.error.issues[0]?.message ?? "Input simulasi tidak valid.",
    });
  }

  const batch = await db
    .select()
    .from(importBatches)
    .where(eq(importBatches.directoryId, directoryId))
    .get();
  if (!batch) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Direktori belum memiliki dataset.",
    });
  }

  const analytics = await db
    .select()
    .from(batchAnalytics)
    .where(eq(batchAnalytics.batchId, batch.id))
    .get();
  if (!analytics) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Analitik dataset belum tersedia.",
    });
  }

  const existing = await db
    .select({ id: simulations.id })
    .from(simulations)
    .where(eq(simulations.batchId, batch.id))
    .get();

  if (existing) {
    await db
      .update(simulations)
      .set({
        title: parsed.data.title,
        scenarioType: parsed.data.scenarioType,
        targetAmount: parsed.data.targetAmount,
        updatedAt: new Date(),
      })
      .where(eq(simulations.id, existing.id));
  } else {
    await db.insert(simulations).values({
      batchId: batch.id,
      title: parsed.data.title,
      scenarioType: parsed.data.scenarioType,
      targetAmount: parsed.data.targetAmount,
    });
  }

  const result = computeReverseSimulation({
    totalIncome: analytics.totalIncome,
    totalExpense: analytics.totalExpense,
    expenseSekunder: analytics.expenseSekunder,
    expenseTersier: analytics.expenseTersier,
    currentBalance: analytics.currentBalance,
    dayCount: batch.dayCount,
    targetAmount: parsed.data.targetAmount,
    targetDays: parsed.data.targetDays,
  });

  return {
    input: parsed.data,
    result,
  };
}
