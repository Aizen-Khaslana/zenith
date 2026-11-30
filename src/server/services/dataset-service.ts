// Service penyimpanan dataset secara atomik: validasi Zod, hitung engine,
// simpan import_batches + transactions + batch_analytics + ai_feedbacks template.

import { TRPCError } from "@trpc/server";
import { and, eq } from "drizzle-orm";

import {
  ENGINE_VERSION,
  MAX_DIRECTORIES_PER_USER,
} from "@/lib/config/constants";
import type { CardTheme } from "@/lib/domain/enums";
import { analyzeDataset } from "@/lib/engine/analytics";
import { detectBoncos } from "@/lib/engine/boncos";
import { computeSafeLimit } from "@/lib/engine/safe-limit";
import { createDatasetPayloadSchema } from "@/lib/schemas/dataset";
import { directoryNameSchema } from "@/lib/schemas/directory";
import { getOwnedDirectory } from "@/server/api/ownership";
import type { Db } from "@/server/db/client";
import {
  aiFeedbacks,
  batchAnalytics,
  directories,
  importBatches,
  transactions,
} from "@/server/db/schema";

import { buildTemplateNarrative } from "./narrative-template";

const TRANSACTION_INSERT_CHUNK = 100;

export type SaveDatasetInput = {
  directoryId?: string;
  directoryName?: string;
  cardTheme?: CardTheme;
  payload: unknown;
};

export async function saveDatasetForUser(
  db: Db,
  userId: string,
  input: SaveDatasetInput,
  today: string,
) {
  const schema = createDatasetPayloadSchema({ today });
  const parsed = schema.safeParse(input.payload);
  if (!parsed.success) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Data transaksi belum valid. Periksa kembali baris yang ditandai.",
      cause: parsed.error,
    });
  }

  const data = parsed.data;
  const analytics = analyzeDataset({
    openingBalance: data.opening_balance,
    transactions: data.transactions,
  });
  const boncos = detectBoncos(data.transactions);
  const safeLimit = computeSafeLimit({
    periodEnd: analytics.periodEnd,
    currentBalance: analytics.currentBalance,
    totalExpense: analytics.totalExpense,
    expensePrimer: analytics.expensePrimer,
    expenseSekunder: analytics.expenseSekunder,
    expenseTersier: analytics.expenseTersier,
  });
  const narrativeJson = JSON.stringify(
    buildTemplateNarrative(analytics, boncos, safeLimit),
  );

  const cardTheme: CardTheme = input.cardTheme ?? "daily";

  return db.transaction(async (tx) => {
    let targetDirId = input.directoryId;

    if (targetDirId) {
      await getOwnedDirectory(tx, userId, targetDirId);
      if (input.directoryName) {
        const nameParsed = directoryNameSchema.safeParse(input.directoryName);
        if (nameParsed.success) {
          await tx
            .update(directories)
            .set({ name: nameParsed.data, updatedAt: new Date() })
            .where(
              and(eq(directories.id, targetDirId), eq(directories.userId, userId)),
            );
        }
      } else {
        await tx
          .update(directories)
          .set({ updatedAt: new Date() })
          .where(
            and(eq(directories.id, targetDirId), eq(directories.userId, userId)),
          );
      }
      // Hapus batch lama bila ada (ON DELETE CASCADE membersihkan anak-anaknya).
      await tx
        .delete(importBatches)
        .where(eq(importBatches.directoryId, targetDirId));
    } else {
      const nameParsed = directoryNameSchema.safeParse(
        input.directoryName ?? "Dataset Baru",
      );
      if (!nameParsed.success) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            nameParsed.error.issues[0]?.message ??
            "Nama direktori tidak valid.",
        });
      }
      const existing = await tx
        .select({ id: directories.id })
        .from(directories)
        .where(eq(directories.userId, userId));
      if (existing.length >= MAX_DIRECTORIES_PER_USER) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: `Maksimal ${MAX_DIRECTORIES_PER_USER} direktori per akun.`,
        });
      }
      const [created] = await tx
        .insert(directories)
        .values({ userId, name: nameParsed.data })
        .returning({ id: directories.id });
      targetDirId = created!.id;
    }

    const [batch] = await tx
      .insert(importBatches)
      .values({
        directoryId: targetDirId,
        fileName: data.file_name,
        fileType: data.file_type,
        cardTheme,
        rowCount: analytics.rowCount,
        openingBalance: data.opening_balance,
        periodStart: analytics.periodStart,
        periodEnd: analytics.periodEnd,
        dayCount: analytics.dayCount,
        activeDayCount: analytics.activeDayCount,
        engineVersion: ENGINE_VERSION,
      })
      .returning();

    const batchId = batch!.id;

    for (let i = 0; i < data.transactions.length; i += TRANSACTION_INSERT_CHUNK) {
      const chunk = data.transactions.slice(i, i + TRANSACTION_INSERT_CHUNK);
      await tx.insert(transactions).values(
        chunk.map((row, idx) => ({
          batchId,
          rowNumber: i + idx + 1,
          trxDate: row.date,
          label: row.label,
          amount: row.amount,
          type: row.type,
          expenseTier: row.expense_tier,
          incomeSource: row.income_source ?? null,
        })),
      );
    }

    await tx.insert(batchAnalytics).values({
      batchId,
      totalIncome: analytics.totalIncome,
      totalExpense: analytics.totalExpense,
      expensePrimer: analytics.expensePrimer,
      expenseSekunder: analytics.expenseSekunder,
      expenseTersier: analytics.expenseTersier,
      currentBalance: analytics.currentBalance,
      ncfRatio: analytics.ncfRatio,
      healthStatus: analytics.healthStatus,
      ratioPrimer: analytics.ratioPrimer,
      ratioSekunder: analytics.ratioSekunder,
      ratioTersier: analytics.ratioTersier,
      burnRate: analytics.burnRate,
      runwayStatus: analytics.runwayStatus,
      runwayDays: analytics.runwayDays,
      regressionStatus: analytics.regressionStatus,
      slopeM: analytics.slopeM,
      interceptC: analytics.interceptC,
      depletionDate: analytics.depletionDate,
      isSaldoSekarat: analytics.isSaldoSekarat,
      sekaratReason: analytics.sekaratReason,
    });

    await tx.insert(aiFeedbacks).values({
      batchId,
      scope: "ANALISIS",
      source: "TEMPLATE",
      modelName: null,
      narrative: narrativeJson,
      attemptCount: 0,
      fallbackReason: "NO_CONSENT",
      latencyMs: 0,
    });

    return { directoryId: targetDirId, batchId };
  });
}
