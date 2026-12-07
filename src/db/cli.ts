import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Client } from "pg";
import { readDatabaseUrl } from "../config";

const databaseDirectory = resolve(__dirname, "../../db");
const migrationLockId = 41582023;

async function migrate(client: Client) {
  const directory = resolve(databaseDirectory, "migrations");
  const filenames = (await readdir(directory)).filter((name) => name.endsWith(".sql")).sort();
  if (filenames.length === 0) {
    throw new Error("No SQL migrations found");
  }

  const applied: string[] = [];
  await client.query("BEGIN");

  try {
    // Serialize migration runners connected to the same database.
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [migrationLockId]);
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const existing = await client.query<{ version: string }>(
      "SELECT version FROM schema_migrations",
    );
    const versions = new Set(existing.rows.map(({ version }) => version));
    for (const filename of filenames) {
      if (versions.has(filename)) continue;

      const sql = await readFile(resolve(directory, filename), "utf8");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [filename]);
      applied.push(filename);
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }

  console.log(
    applied.length ? `Applied migrations: ${applied.join(", ")}` : "Migrations already up to date.",
  );
}

async function seed(client: Client) {
  const sql = await readFile(resolve(databaseDirectory, "seeds/001_services.sql"), "utf8");
  const result = await client.query(sql);
  console.log(`Catalog seed inserted ${result.rowCount} service(s).`);
}

async function main() {
  const command = process.argv[2];
  if (command !== "migrate" && command !== "seed") {
    throw new Error("Expected the database command migrate or seed");
  }

  const client = new Client({
    connectionString: readDatabaseUrl(process.env),
    connectionTimeoutMillis: 2000,
  });

  try {
    await client.connect();
    await (command === "migrate" ? migrate(client) : seed(client));
  } finally {
    await client.end();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
