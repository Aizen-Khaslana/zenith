import { z } from "zod";

import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import {
  deleteSimulationForDirectory,
  saveSimulationForDirectory,
} from "@/server/services/simulation-service";

export const simulationRouter = createTRPCRouter({
  save: protectedProcedure
    .input(
      z.object({
        directoryId: z.string().min(1),
        simulationId: z.string().min(1).optional(),
        input: z.unknown(),
      }),
    )
    .mutation(({ ctx, input }) =>
      saveSimulationForDirectory(
        ctx.db,
        ctx.user.id,
        input.directoryId,
        input.input,
        input.simulationId,
      ),
    ),

  delete: protectedProcedure
    .input(
      z.object({
        directoryId: z.string().min(1),
        simulationId: z.string().min(1),
      }),
    )
    .mutation(({ ctx, input }) =>
      deleteSimulationForDirectory(
        ctx.db,
        ctx.user.id,
        input.directoryId,
        input.simulationId,
      ),
    ),
});
