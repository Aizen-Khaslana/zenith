import { z } from "zod";

import { jakartaToday } from "@/lib/date/calendar";
import { CARD_THEMES } from "@/lib/domain/enums";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { saveDatasetForUser } from "@/server/services/dataset-service";

export const datasetRouter = createTRPCRouter({
  save: protectedProcedure
    .input(
      z.object({
        directoryId: z.string().min(1).optional(),
        directoryName: z.string().optional(),
        cardTheme: z.enum(CARD_THEMES).optional(),
        payload: z.record(z.unknown()),
      }),
    )
    .mutation(({ ctx, input }) =>
      saveDatasetForUser(ctx.db, ctx.user.id, input, jakartaToday(new Date())),
    ),
});
