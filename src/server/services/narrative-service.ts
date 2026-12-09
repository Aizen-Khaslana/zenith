// Layanan narasi AI per direktori (docs/KEPUTUSAN.md K9 sampai K14).
// Alur: muat analitik, bangun payload dan input_hash, cek persetujuan, cek baris
// tersimpan dan jeda, panggil Gemini, validasi, simpan (upsert per
// batch_id + scope), atau jatuh ke template. Pemanggil Gemini disuntikkan.
//
// Aman sebelum migrasi 0005: semua akses kolom baru dibungkus try/catch dan
// jatuh ke template dengan status UNAVAILABLE, galatnya hanya dicatat di log.

import { TRPCError } from "@trpc/server";
import { and, asc, eq } from "drizzle-orm";

import { dashboardWarnings } from "@/app/_components/dashboard/dashboard-warnings";
import { computeInputHash } from "@/lib/ai/hash";
import {
  buildAiInputs,
  buildPayload,
  posLabels,
  type AiScope,
  type PayloadByScope,
  type RunwayPayload,
} from "@/lib/ai/payload";
import { SYSTEM_INSTRUCTION, buildUserMessage } from "@/lib/ai/prompt";
import { placeholderValues, renderContent } from "@/lib/ai/render";
import { riskExplanation } from "@/lib/ai/risk-explanation";
import {
  GEMINI_RESPONSE_SCHEMAS,
  OUTPUT_SCHEMAS,
  validateOutput,
  type OutputByScope,
} from "@/lib/ai/schema";
import { buildTemplate } from "@/lib/ai/template";
import { AI_COOLDOWN_MS } from "@/lib/config/constants";
import { jakartaToday } from "@/lib/date/calendar";
import type { EngineResult } from "@/lib/engine/types";
import { getOwnedDirectory } from "@/server/api/ownership";
import { users } from "@/server/db/auth-schema";
import type { Db } from "@/server/db/client";
import {
  aiFeedbacks,
  batchAnalytics,
  importBatches,
  transactions,
} from "@/server/db/schema";

import { resolveAnalytics, toEngineTransactions } from "./analytics-reader";
import type { GeminiCaller } from "./ai/gemini-client";

export const AI_CONSENTS = ["GRANTED", "DECLINED"] as const;
export type AiConsent = (typeof AI_CONSENTS)[number];

/**
 * DONE: hasil Gemini dengan hash sama (tombol "Analisis sudah dibuat").
 * READY: boleh memanggil Gemini (tombol "Generate analisis" aktif).
 * NEEDS_CONSENT: persetujuan belum GRANTED; template dihitung saat dibaca.
 * COOLDOWN: percobaan terakhir gagal dan jeda belum lewat (retryAt).
 * UNAVAILABLE: kunci Gemini belum diisi atau migrasi belum diterapkan.
 */
export type NarrativeStatus =
  "DONE" | "READY" | "NEEDS_CONSENT" | "COOLDOWN" | "UNAVAILABLE";

export type NarrativeView<S extends AiScope = AiScope> = {
  scope: S;
  source: "GEMINI" | "TEMPLATE";
  /** Placeholder sudah diganti nilai tampilan, termasuk nama pos asli. */
  content: OutputByScope[S];
  /**
   * Penjelasan risiko tab Runway, ditulis server dari kode alasan risiko
   * (K28), sama untuk Gemini dan template. null untuk scope lain.
   */
  riskExplanation: string | null;
  status: NarrativeStatus;
  /** Epoch milidetik saat jeda selesai, hanya untuk COOLDOWN. */
  retryAt: number | null;
  /** Percobaan terakhir untuk data ini gagal (template tersimpan). */
  lastFailed: boolean;
  consent: AiConsent | null;
};

export type NarrativeDeps = {
  /** null bila GEMINI_API_KEY belum diisi. */
  gemini: GeminiCaller | null;
  now: () => Date;
  log?: (message: string, meta?: Record<string, unknown>) => void;
};

const defaultLog = (message: string, meta?: Record<string, unknown>) =>
  console.error(`[narrative] ${message}`, meta ?? {});

// ---------------------------------------------------------------------------
// Persetujuan AI (K10)

export async function readAiConsent(
  db: Db,
  userId: string,
  log: NarrativeDeps["log"] = defaultLog,
): Promise<{ consent: AiConsent | null; available: boolean }> {
  try {
    const row = await db
      .select({ aiConsent: users.aiConsent })
      .from(users)
      .where(eq(users.id, userId))
      .get();
    return { consent: row?.aiConsent ?? null, available: true };
  } catch (error) {
    log("kolom users.ai_consent belum tersedia", { error: String(error) });
    return { consent: null, available: false };
  }
}

export async function writeAiConsent(
  db: Db,
  userId: string,
  consent: AiConsent,
  now: Date,
  log: NarrativeDeps["log"] = defaultLog,
): Promise<{ consent: AiConsent }> {
  try {
    await db
      .update(users)
      .set({ aiConsent: consent, aiConsentAt: now })
      .where(eq(users.id, userId));
  } catch (error) {
    log("gagal menyimpan users.ai_consent", { error: String(error) });
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message: "Pengaturan ringkasan AI belum bisa disimpan. Coba lagi nanti.",
    });
  }
  return { consent };
}

// ---------------------------------------------------------------------------
// Konteks

type ScopeContext<S extends AiScope> = {
  batchId: string;
  payload: PayloadByScope[S];
  hash: string;
  /** Nilai tampilan, termasuk nama pos asli. */
  display: Record<string, string>;
  template: OutputByScope[S];
};

async function loadScopeContext<S extends AiScope>(
  db: Db,
  userId: string,
  directoryId: string,
  scope: S,
  today: string,
): Promise<ScopeContext<S>> {
  const dir = await getOwnedDirectory(db, userId, directoryId);
  const batch = await db
    .select()
    .from(importBatches)
    .where(eq(importBatches.directoryId, dir.id))
    .get();
  if (!batch) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Dataset belum tersedia pada direktori ini.",
    });
  }
  const [stored, rows] = await Promise.all([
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
  ]);
  const resolved = resolveAnalytics(batch, stored ?? null, rows);
  if (!resolved) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Dataset belum tersedia pada direktori ini.",
    });
  }
  const analytics: EngineResult = {
    ...resolved,
    rowCount: batch.rowCount,
    periodStart: batch.periodStart,
    periodEnd: batch.periodEnd,
    dayCount: batch.dayCount,
    activeDayCount: batch.activeDayCount,
  };
  const warningCodes = dashboardWarnings(analytics, today).runway.map(
    (w) => w.code,
  );
  const inputs = buildAiInputs({
    analytics,
    openingBalance: batch.openingBalance,
    transactions: toEngineTransactions(rows),
    warningCodes,
  });
  const payload = buildPayload(scope, inputs);
  return {
    batchId: batch.id,
    payload,
    hash: computeInputHash(scope, payload),
    display: placeholderValues(scope, payload, posLabels(inputs)),
    template: buildTemplate(scope, payload),
  };
}

type StoredRow = {
  source: "GEMINI" | "TEMPLATE";
  narrative: string;
  inputHash: string | null;
  createdAt: Date;
  updatedAt: Date | null;
};

async function readStoredRow(
  db: Db,
  batchId: string,
  scope: AiScope,
  log: NonNullable<NarrativeDeps["log"]>,
): Promise<{ ok: true; row: StoredRow | null } | { ok: false }> {
  try {
    const row = await db
      .select({
        source: aiFeedbacks.source,
        narrative: aiFeedbacks.narrative,
        inputHash: aiFeedbacks.inputHash,
        createdAt: aiFeedbacks.createdAt,
        updatedAt: aiFeedbacks.updatedAt,
      })
      .from(aiFeedbacks)
      .where(
        and(eq(aiFeedbacks.batchId, batchId), eq(aiFeedbacks.scope, scope)),
      )
      .get();
    return { ok: true, row: row ?? null };
  } catch (error) {
    log("kolom ai_feedbacks Sesi A belum tersedia", { error: String(error) });
    return { ok: false };
  }
}

function parseStored<S extends AiScope>(
  scope: S,
  narrative: string,
): OutputByScope[S] | null {
  try {
    const parsed = OUTPUT_SCHEMAS[scope].safeParse(JSON.parse(narrative));
    return parsed.success ? (parsed.data as OutputByScope[S]) : null;
  } catch {
    return null;
  }
}

function makeView<S extends AiScope>(
  ctx: ScopeContext<S>,
  scope: S,
  args: {
    source: "GEMINI" | "TEMPLATE";
    raw: OutputByScope[S];
    status: NarrativeStatus;
    consent: AiConsent | null;
    retryAt?: number | null;
    lastFailed?: boolean;
  },
): NarrativeView<S> {
  return {
    scope,
    source: args.source,
    content: renderContent(args.raw, ctx.display),
    riskExplanation:
      scope === "RUNWAY"
        ? riskExplanation(ctx.payload as RunwayPayload)
        : null,
    status: args.status,
    retryAt: args.retryAt ?? null,
    lastFailed: args.lastFailed ?? false,
    consent: args.consent,
  };
}

type Decision<S extends AiScope> =
  | { final: NarrativeView<S> }
  | { final: null; consent: AiConsent; lastFailed: boolean };

/** Langkah bersama get dan generate sampai tepat sebelum memanggil Gemini. */
async function decide<S extends AiScope>(
  db: Db,
  userId: string,
  scope: S,
  ctx: ScopeContext<S>,
  deps: NarrativeDeps,
): Promise<Decision<S>> {
  const log = deps.log ?? defaultLog;
  const template = (
    status: NarrativeStatus,
    consent: AiConsent | null,
    extra: { retryAt?: number | null; lastFailed?: boolean } = {},
  ) => ({
    final: makeView(ctx, scope, {
      source: "TEMPLATE",
      raw: ctx.template,
      status,
      consent,
      ...extra,
    }),
  });

  const { consent, available } = await readAiConsent(db, userId, log);
  if (!available) return template("UNAVAILABLE", null);
  // NO_CONSENT tidak disimpan: template dihitung saat dibaca (K12).
  if (consent !== "GRANTED") return template("NEEDS_CONSENT", consent);

  const stored = await readStoredRow(db, ctx.batchId, scope, log);
  if (!stored.ok) return template("UNAVAILABLE", consent);
  const row = stored.row;
  const sameHash = row !== null && row.inputHash === ctx.hash;

  if (row && sameHash && row.source === "GEMINI") {
    const raw = parseStored(scope, row.narrative);
    if (raw) {
      return {
        final: makeView(ctx, scope, {
          source: "GEMINI",
          raw,
          status: "DONE",
          consent,
        }),
      };
    }
  }

  const lastFailed = row !== null && sameHash && row.source === "TEMPLATE";
  if (row && lastFailed) {
    const since = (row.updatedAt ?? row.createdAt).getTime();
    const retryAt = since + AI_COOLDOWN_MS[scope];
    if (deps.now().getTime() < retryAt) {
      const raw = parseStored(scope, row.narrative) ?? ctx.template;
      return {
        final: makeView(ctx, scope, {
          source: "TEMPLATE",
          raw,
          status: "COOLDOWN",
          consent,
          retryAt,
          lastFailed: true,
        }),
      };
    }
  }

  if (!deps.gemini) return template("UNAVAILABLE", consent, { lastFailed });
  return { final: null, consent, lastFailed };
}

/** narrative.get: hanya membaca, tidak pernah memanggil Gemini. */
export async function getNarrative<S extends AiScope>(
  db: Db,
  userId: string,
  directoryId: string,
  scope: S,
  deps: NarrativeDeps,
): Promise<NarrativeView<S>> {
  const ctx = await loadScopeContext(
    db,
    userId,
    directoryId,
    scope,
    jakartaToday(deps.now()),
  );
  const decision = await decide(db, userId, scope, ctx, deps);
  if (decision.final) return decision.final;
  return makeView(ctx, scope, {
    source: "TEMPLATE",
    raw: ctx.template,
    status: "READY",
    consent: decision.consent,
    lastFailed: decision.lastFailed,
  });
}

// Panggilan yang sedang berjalan per batch, scope, dan hash, agar dua
// permintaan bersamaan tidak memanggil Gemini dua kali.
const inFlight = new Map<string, Promise<NarrativeView>>();

/** narrative.ensure dan narrative.generate. */
export async function generateNarrative<S extends AiScope>(
  db: Db,
  userId: string,
  directoryId: string,
  scope: S,
  deps: NarrativeDeps,
): Promise<NarrativeView<S>> {
  const ctx = await loadScopeContext(
    db,
    userId,
    directoryId,
    scope,
    jakartaToday(deps.now()),
  );
  const decision = await decide(db, userId, scope, ctx, deps);
  if (decision.final) return decision.final;

  const key = `${ctx.batchId}:${scope}:${ctx.hash}`;
  const running = inFlight.get(key);
  if (running) return running as Promise<NarrativeView<S>>;

  const task = callAndStore(db, scope, ctx, decision.consent, deps).finally(
    () => inFlight.delete(key),
  );
  inFlight.set(key, task);
  return task;
}

async function callAndStore<S extends AiScope>(
  db: Db,
  scope: S,
  ctx: ScopeContext<S>,
  consent: AiConsent,
  deps: NarrativeDeps,
): Promise<NarrativeView<S>> {
  const log = deps.log ?? defaultLog;
  const gemini = deps.gemini!;
  const outcome = await gemini({
    systemInstruction: SYSTEM_INSTRUCTION,
    userMessage: buildUserMessage(scope, ctx.payload),
    responseSchema: GEMINI_RESPONSE_SCHEMAS[scope],
    validate: (data) => {
      const result = validateOutput(scope, data, ctx.display);
      return result.ok ? [] : result.issues;
    },
    // Hanya kolom dan aturan yang dilanggar; teks mentah tidak dicatat.
    onInvalid: (issues, attempt) =>
      log("keluaran Gemini tidak lolos validasi", { scope, attempt, issues }),
  });

  let accepted: OutputByScope[S] | null = null;
  if (outcome.ok) {
    // Sudah lolos validate di pemanggil; diulang untuk mendapat nilai bertipe.
    const result = validateOutput(scope, outcome.data, ctx.display);
    if (result.ok) accepted = result.value;
    if (outcome.usedFallback)
      log("narasi dibuat model cadangan", {
        scope,
        model: outcome.model,
        attempts: outcome.attempts,
      });
  } else {
    log("panggilan Gemini gagal", {
      scope,
      model: outcome.model,
      failure: outcome.failure,
      detail: outcome.detail,
      attempts: outcome.attempts,
    });
  }

  const now = deps.now();
  const values = {
    batchId: ctx.batchId,
    scope,
    source: accepted ? ("GEMINI" as const) : ("TEMPLATE" as const),
    modelName: outcome.model,
    narrative: JSON.stringify(accepted ?? ctx.template),
    attemptCount: outcome.attempts,
    // Semua kegagalan teknis dicatat API_ERROR; rinciannya hanya di log (K12).
    fallbackReason: accepted ? null : ("API_ERROR" as const),
    latencyMs: Math.round(outcome.latencyMs),
    inputHash: ctx.hash,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await db
      .insert(aiFeedbacks)
      .values(values)
      .onConflictDoUpdate({
        target: [aiFeedbacks.batchId, aiFeedbacks.scope],
        set: {
          source: values.source,
          modelName: values.modelName,
          narrative: values.narrative,
          attemptCount: values.attemptCount,
          fallbackReason: values.fallbackReason,
          latencyMs: values.latencyMs,
          inputHash: values.inputHash,
          updatedAt: now,
        },
      });
  } catch (error) {
    log("gagal menyimpan ai_feedbacks", { scope, error: String(error) });
  }

  if (accepted) {
    return makeView(ctx, scope, {
      source: "GEMINI",
      raw: accepted,
      status: "DONE",
      consent,
    });
  }
  return makeView(ctx, scope, {
    source: "TEMPLATE",
    raw: ctx.template,
    status: "COOLDOWN",
    consent,
    retryAt: now.getTime() + AI_COOLDOWN_MS[scope],
    lastFailed: true,
  });
}
