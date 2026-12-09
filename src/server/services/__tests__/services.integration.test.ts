import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";

import { MAX_DIRECTORIES_PER_USER } from "@/lib/config/constants";
import { DIRECTORY_LIMIT_MESSAGE } from "@/lib/messages";
import { insertDirectory, insertUser } from "@/server/db/__tests__/fixtures";
import { createTestDb, type TestDb } from "@/server/db/__tests__/helpers";
import { aiFeedbacks, importBatches } from "@/server/db/schema";

import { saveDatasetForUser } from "../dataset-service";
import { createUserDirectory } from "../directory-service";

// Database libSQL berkas sementara (CLAUDE.md, Database bersama).
let t: TestDb;

beforeEach(async () => {
  t = await createTestDb();
});

afterEach(async () => {
  await t.cleanup();
});

async function errorOf(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (e) {
    return e instanceof TRPCError ? { code: e.code, message: e.message } : e;
  }
  return null;
}

const payload = {
  file_name: "input-sheets.manual",
  file_type: "MANUAL",
  opening_balance: 0,
  transactions: [
    {
      date: "2026-11-01",
      label: "Kiriman",
      amount: 100_000,
      type: "PEMASUKAN",
      expense_tier: null,
      income_source: "INTERNAL",
    },
    {
      date: "2026-11-02",
      label: "Makan",
      amount: 20_000,
      type: "PENGELUARAN",
      expense_tier: "PRIMER",
    },
  ],
};

describe("batas direktori (AC-01.11, audit 2.9)", () => {
  test("direktori ke-11 ditolak TOO_MANY_REQUESTS dengan pesan Lampiran B", async () => {
    const user = await insertUser(t.db, "a");
    for (let i = 0; i < MAX_DIRECTORIES_PER_USER; i++) {
      await createUserDirectory(t.db, user, `Dir ${i + 1}`);
    }
    expect(
      await errorOf(() => createUserDirectory(t.db, user, "Lebih")),
    ).toEqual({
      code: "TOO_MANY_REQUESTS",
      message: DIRECTORY_LIMIT_MESSAGE,
    });
    expect(
      await errorOf(() =>
        saveDatasetForUser(
          t.db,
          user,
          { directoryName: "Baru", payload },
          "2026-12-08",
        ),
      ),
    ).toEqual({ code: "TOO_MANY_REQUESTS", message: DIRECTORY_LIMIT_MESSAGE });
  });
});

describe("saveDatasetForUser", () => {
  test("tidak menyimpan narasi TEMPLATE dan menamai dataset manual (audit 2.6, 2.17)", async () => {
    const user = await insertUser(t.db, "a");
    const dir = await insertDirectory(t.db, user);
    const { batchId } = await saveDatasetForUser(
      t.db,
      user,
      { directoryId: dir, payload },
      "2026-12-08",
    );
    const feedback = await t.db
      .select()
      .from(aiFeedbacks)
      .where(eq(aiFeedbacks.batchId, batchId));
    expect(feedback).toEqual([]);
    const batch = await t.db
      .select()
      .from(importBatches)
      .where(eq(importBatches.id, batchId))
      .get();
    expect(batch?.fileName).toBe("Input manual");
  });
});
