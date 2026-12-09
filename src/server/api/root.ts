import { accountRouter } from "@/server/api/routers/account";
import { datasetRouter } from "@/server/api/routers/dataset";
import { directoryRouter } from "@/server/api/routers/directory";
import { narrativeRouter } from "@/server/api/routers/narrative";
import { simulationRouter } from "@/server/api/routers/simulation";
import { createCallerFactory, createTRPCRouter } from "@/server/api/trpc";

/**
 * Router utama aplikasi Zenith.
 */
export const appRouter = createTRPCRouter({
  directory: directoryRouter,
  dataset: datasetRouter,
  simulation: simulationRouter,
  account: accountRouter,
  narrative: narrativeRouter,
});

export type AppRouter = typeof appRouter;

export const createCaller = createCallerFactory(appRouter);
