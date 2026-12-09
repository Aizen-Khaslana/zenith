import { z } from "zod";

import { AI_SCOPES } from "@/lib/ai/payload";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { narrativeDeps } from "@/server/services/ai/default-deps";
import {
  generateNarrative,
  getNarrative,
} from "@/server/services/narrative-service";

const directoryId = z.string().min(1);

// Narasi AI per direktori (docs/KEPUTUSAN.md K9 sampai K12). Kepemilikan
// direktori diperiksa di layanan lewat getOwnedDirectory.
export const narrativeRouter = createTRPCRouter({
  /** Hasil tersimpan bila hash cocok, selain itu template. Tanpa Gemini. */
  get: protectedProcedure
    .input(z.object({ directoryId, scope: z.enum(AI_SCOPES) }))
    .query(({ ctx, input }) =>
      getNarrative(
        ctx.db,
        ctx.user.id,
        input.directoryId,
        input.scope,
        narrativeDeps(),
      ),
    ),

  /** Ringkasan Dashboard, dipanggil otomatis sekali per pemuatan. */
  ensure: protectedProcedure
    .input(z.object({ directoryId }))
    .mutation(({ ctx, input }) =>
      generateNarrative(
        ctx.db,
        ctx.user.id,
        input.directoryId,
        "DASHBOARD",
        narrativeDeps(),
      ),
    ),

  /** Tombol "Generate analisis" pada tab Analisis Keuangan dan Runway. */
  generate: protectedProcedure
    .input(z.object({ directoryId, scope: z.enum(["ANALISIS", "RUNWAY"]) }))
    .mutation(({ ctx, input }) =>
      generateNarrative(
        ctx.db,
        ctx.user.id,
        input.directoryId,
        input.scope,
        narrativeDeps(),
      ),
    ),
});
