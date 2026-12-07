import { Pool } from "pg";
import { createApp } from "./app";
import { readConfig } from "./config";

const { databaseUrl, port } = readConfig(process.env);
const pool = new Pool({
  connectionString: databaseUrl,
  connectionTimeoutMillis: 2000,
  query_timeout: 2000,
});

pool.on("error", (error) => {
  console.error("PostgreSQL idle connection error:", error.message);
});

const server = createApp(pool).listen(port, "0.0.0.0", () => {
  console.log(`AgendaFácil API listening on port ${port}`);
});

function shutdown() {
  process.off("SIGINT", shutdown);
  process.off("SIGTERM", shutdown);

  server.close((error) => {
    if (error) {
      console.error("HTTP server shutdown error:", error.message);
      process.exitCode = 1;
    }

    void pool.end().catch((poolError: Error) => {
      console.error("PostgreSQL pool shutdown error:", poolError.message);
      process.exitCode = 1;
    });
  });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
