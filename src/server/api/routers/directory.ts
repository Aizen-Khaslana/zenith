import { z } from "zod";

import { CARD_THEMES } from "@/lib/domain/enums";
import { createTRPCRouter, protectedProcedure } from "@/server/api/trpc";
import {
  createUserDirectory,
  deleteUserDirectory,
  getDirectoryDetail,
  listUserDirectories,
  renameUserDirectory,
  updateBatchCardTheme,
} from "@/server/services/directory-service";

export const directoryRouter = createTRPCRouter({
  list: protectedProcedure.query(({ ctx }) =>
    listUserDirectories(ctx.db, ctx.user.id),
  ),

  get: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .query(({ ctx, input }) =>
      getDirectoryDetail(ctx.db, ctx.user.id, input.id),
    ),

  create: protectedProcedure
    .input(z.object({ name: z.string() }))
    .mutation(({ ctx, input }) =>
      createUserDirectory(ctx.db, ctx.user.id, input.name),
    ),

  rename: protectedProcedure
    .input(z.object({ id: z.string().min(1), name: z.string() }))
    .mutation(({ ctx, input }) =>
      renameUserDirectory(ctx.db, ctx.user.id, input.id, input.name),
    ),

  updateTheme: protectedProcedure
    .input(
      z.object({
        id: z.string().min(1),
        cardTheme: z.enum(CARD_THEMES),
      }),
    )
    .mutation(({ ctx, input }) =>
      updateBatchCardTheme(ctx.db, ctx.user.id, input.id, input.cardTheme),
    ),

  delete: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ ctx, input }) =>
      deleteUserDirectory(ctx.db, ctx.user.id, input.id),
    ),
});
