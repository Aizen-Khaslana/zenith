import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import {
  AI_CONSENTS,
  readAiConsent,
  writeAiConsent,
} from "@/server/services/narrative-service";

// Persetujuan ringkasan AI per akun (docs/KEPUTUSAN.md K10).
export const accountRouter = createTRPCRouter({
  getAiConsent: protectedProcedure.query(({ ctx }) =>
    readAiConsent(ctx.db, ctx.user.id),
  ),

  setAiConsent: protectedProcedure
    .input(z.object({ consent: z.enum(AI_CONSENTS) }))
    .mutation(({ ctx, input }) =>
      writeAiConsent(ctx.db, ctx.user.id, input.consent, new Date()),
    ),
});
