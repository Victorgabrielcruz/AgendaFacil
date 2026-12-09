import express, { type ErrorRequestHandler } from "express";
import type { Pool } from "pg";
import { withTransaction, type RunInTransaction } from "./db/transaction";
import { documentationRouter } from "./http/docs";
import { sendError } from "./http/errors";
import { systemClock, type Clock } from "./modules/appointments/clock";
import { createAppointmentsRouter } from "./modules/appointments/routes";
import { createServicesRouter } from "./modules/services/routes";

const handleUnexpectedError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  console.error("Unexpected API error:", error instanceof Error ? error.message : error);
  sendError(response, 500, "INTERNAL_ERROR", "Erro interno ao processar a requisição.");
};

type AppOptions = {
  clock?: Clock;
  runInTransaction?: RunInTransaction;
};

export function createApp(database: Pick<Pool, "query" | "connect">, options: AppOptions = {}) {
  const app = express();
  const clock = options.clock ?? systemClock;
  const runInTransaction: RunInTransaction =
    options.runInTransaction ?? ((work) => withTransaction(database, work));
  app.disable("x-powered-by");

  app.get("/health", async (_request, response) => {
    try {
      await database.query("SELECT 1");
    } catch {
      response.status(503).json({ status: "unavailable" });
      return;
    }

    response.json({ status: "ok" });
  });

  app.use("/services", createServicesRouter(database));
  app.use("/appointments", createAppointmentsRouter(database, runInTransaction, clock));
  app.use(documentationRouter);
  app.use((_request, response) => {
    sendError(response, 404, "NOT_FOUND", "Recurso não encontrado.");
  });
  app.use(handleUnexpectedError);

  return app;
}
