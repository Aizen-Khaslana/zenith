import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import { saveSimulationForDirectory } from "@/server/services/simulation-service";

export const simulationRouter = createTRPCRouter({
  save: protectedProcedure
    .input(
      z.object({
        directoryId: z.string().min(1),
        input: z.unknown(),
      }),
    )
    .mutation(({ ctx, input }) =>
      saveSimulationForDirectory(
        ctx.db,
        ctx.user.id,
        input.directoryId,
        input.input,
      ),
    ),
});
