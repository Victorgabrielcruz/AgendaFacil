import express from "express";
import type { Pool } from "pg";

export function createApp(database: Pick<Pool, "query">) {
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

  return app;
}
