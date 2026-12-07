import express, { type ErrorRequestHandler } from "express";
import type { Queryable } from "./db/queryable";
import { createServicesRouter } from "./modules/services/routes";

const handleUnexpectedError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error);
    return;
  }

  console.error("Unexpected API error:", error instanceof Error ? error.message : error);
  response.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Erro interno ao processar a requisição.",
    },
  });
};

export function createApp(database: Queryable) {
  const app = express();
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
  app.use(handleUnexpectedError);

  return app;
}
