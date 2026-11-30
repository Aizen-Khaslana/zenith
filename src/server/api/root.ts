import { datasetRouter } from "@/server/api/routers/dataset";
import { directoryRouter } from "@/server/api/routers/directory";
import { simulationRouter } from "@/server/api/routers/simulation";
import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";

/**
 * Router utama aplikasi Zenith.
 */
export const appRouter = createTRPCRouter({
  directory: directoryRouter,
  dataset: datasetRouter,
  simulation: simulationRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
