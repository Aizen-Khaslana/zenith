// Service simulasi skenario multi-skenario (1:N per batch).
import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";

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
  simulationId?: string,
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

  let savedRow;
  if (simulationId) {
    const existing = await db
      .select()
      .from(simulations)
      .where(
        and(
          eq(simulations.id, simulationId),
          eq(simulations.batchId, batch.id),
        ),
      )
      .get();
    if (!existing) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Skenario simulasi tidak ditemukan.",
      });
    }
    const [updated] = await db
      .update(simulations)
      .set({
        title: parsed.data.title,
        scenarioType: parsed.data.scenarioType,
        targetAmount: parsed.data.targetAmount,
        targetDays: parsed.data.targetDays,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(simulations.id, simulationId),
          eq(simulations.batchId, batch.id),
        ),
      )
      .returning();
    savedRow = updated!;
  } else {
    const [created] = await db
      .insert(simulations)
      .values({
        batchId: batch.id,
        title: parsed.data.title,
        scenarioType: parsed.data.scenarioType,
        targetAmount: parsed.data.targetAmount,
        targetDays: parsed.data.targetDays,
      })
      .returning();
    savedRow = created!;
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
    simulation: savedRow,
    input: parsed.data,
    result,
  };
}

export async function deleteSimulationForDirectory(
  db: Db,
  userId: string,
  directoryId: string,
  simulationId: string,
) {
  await getOwnedDirectory(db, userId, directoryId);
  const batch = await db
    .select({ id: importBatches.id })
    .from(importBatches)
    .where(eq(importBatches.directoryId, directoryId))
    .get();
  if (!batch) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Direktori belum memiliki dataset.",
    });
  }

  await db
    .delete(simulations)
    .where(
      and(eq(simulations.id, simulationId), eq(simulations.batchId, batch.id)),
    );
  return { deleted: true };
}
