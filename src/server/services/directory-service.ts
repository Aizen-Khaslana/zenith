// Service direktori data: list, detail, create, rename, update theme, delete.
import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq } from "drizzle-orm";

import { MAX_DIRECTORIES_PER_USER } from "@/lib/config/constants";
import { DIRECTORY_LIMIT_MESSAGE } from "@/lib/messages";
import type { CardTheme } from "@/lib/domain/enums";
import { directoryNameSchema } from "@/lib/schemas/directory";
import { getOwnedDirectory } from "@/server/api/ownership";
import type { Db } from "@/server/db/client";
import {
  aiFeedbacks,
  batchAnalytics,
  directories,
  importBatches,
  simulations,
  transactions,
} from "@/server/db/schema";

import { isStaleBatch, resolveAnalytics } from "./analytics-reader";

export async function listUserDirectories(db: Db, userId: string) {
  const dirs = await db
    .select()
    .from(directories)
    .where(eq(directories.userId, userId))
    .orderBy(desc(directories.updatedAt));

  if (dirs.length === 0) return [];

  const results = await Promise.all(
    dirs.map(async (dir) => {
      const batch = await db
        .select()
        .from(importBatches)
        .where(eq(importBatches.directoryId, dir.id))
        .get();
      if (!batch) {
        return { ...dir, batch: null, analytics: null };
      }
      const stored = await db
        .select()
        .from(batchAnalytics)
        .where(eq(batchAnalytics.batchId, batch.id))
        .get();
      // Hitung ulang saat dibaca bila versi engine berbeda (PRD 7.9).
      const rows = isStaleBatch(batch)
        ? await db
            .select()
            .from(transactions)
            .where(eq(transactions.batchId, batch.id))
            .orderBy(asc(transactions.rowNumber))
        : [];
      const analytics = resolveAnalytics(batch, stored ?? null, rows);
      return { ...dir, batch, analytics };
    }),
  );

  return results;
}

export async function getDirectoryDetail(
  db: Db,
  userId: string,
  directoryId: string,
) {
  const dir = await getOwnedDirectory(db, userId, directoryId);
  const batch = await db
    .select()
    .from(importBatches)
    .where(eq(importBatches.directoryId, dir.id))
    .get();

  if (!batch) {
    return {
      directory: dir,
      batch: null,
      analytics: null,
      transactions: [],
      simulations: [],
      aiFeedback: null,
    };
  }

  const [analytics, trxRows, simRows, feedback] = await Promise.all([
    db
      .select()
      .from(batchAnalytics)
      .where(eq(batchAnalytics.batchId, batch.id))
      .get(),
    db
      .select()
      .from(transactions)
      .where(eq(transactions.batchId, batch.id))
      .orderBy(asc(transactions.rowNumber)),
    db
      .select()
      .from(simulations)
      .where(eq(simulations.batchId, batch.id))
      .orderBy(desc(simulations.updatedAt)),
    // Kolom dipilih eksplisit agar aman sebelum migrasi 0005 diterapkan.
    db
      .select({ narrative: aiFeedbacks.narrative })
      .from(aiFeedbacks)
      .where(
        and(
          eq(aiFeedbacks.batchId, batch.id),
          eq(aiFeedbacks.scope, "ANALISIS"),
          // Baris TEMPLATE lama diabaikan: narasi template dibangun saat
          // dibaca agar selalu sesuai engine terbaru (audit butir 2.6).
          eq(aiFeedbacks.source, "GEMINI"),
        ),
      )
      .get(),
  ]);

  return {
    directory: dir,
    batch,
    analytics: resolveAnalytics(batch, analytics ?? null, trxRows),
    transactions: trxRows,
    simulations: simRows,
    aiFeedback: feedback ?? null,
  };
}

export async function createUserDirectory(
  db: Db,
  userId: string,
  rawName: string,
) {
  const parsed = directoryNameSchema.safeParse(rawName);
  if (!parsed.success) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: parsed.error.issues[0]?.message ?? "Nama direktori tidak valid.",
    });
  }

  // Batas diperiksa di dalam transaksi yang sama dengan insert (PRD 6.5).
  return db.transaction(async (tx) => {
    const existing = await tx
      .select({ id: directories.id })
      .from(directories)
      .where(eq(directories.userId, userId));
    if (existing.length >= MAX_DIRECTORIES_PER_USER) {
      throw new TRPCError({
        code: "TOO_MANY_REQUESTS",
        message: DIRECTORY_LIMIT_MESSAGE,
      });
    }

    const [created] = await tx
      .insert(directories)
      .values({ userId, name: parsed.data })
      .returning();
    return created!;
  });
}

export async function renameUserDirectory(
  db: Db,
  userId: string,
  directoryId: string,
  rawName: string,
) {
  await getOwnedDirectory(db, userId, directoryId);
  const parsed = directoryNameSchema.safeParse(rawName);
  if (!parsed.success) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: parsed.error.issues[0]?.message ?? "Nama direktori tidak valid.",
    });
  }

  const [updated] = await db
    .update(directories)
    .set({ name: parsed.data, updatedAt: new Date() })
    .where(
      and(eq(directories.id, directoryId), eq(directories.userId, userId)),
    )
    .returning();
  return updated!;
}

export async function updateBatchCardTheme(
  db: Db,
  userId: string,
  directoryId: string,
  cardTheme: CardTheme,
) {
  await getOwnedDirectory(db, userId, directoryId);
  const [updated] = await db
    .update(importBatches)
    .set({ cardTheme })
    .where(eq(importBatches.directoryId, directoryId))
    .returning();
  if (!updated) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Dataset belum tersedia pada direktori ini.",
    });
  }
  return updated;
}

export async function deleteUserDirectory(
  db: Db,
  userId: string,
  directoryId: string,
) {
  await getOwnedDirectory(db, userId, directoryId);
  await db
    .delete(directories)
    .where(
      and(eq(directories.id, directoryId), eq(directories.userId, userId)),
    );
  return { deleted: true };
}
