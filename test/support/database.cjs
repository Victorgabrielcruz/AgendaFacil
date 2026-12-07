const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { Pool } = require("pg");

const execute = promisify(execFile);

async function prepareTestDatabase() {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString || new URL(connectionString).pathname !== "/agenda_test") {
    throw new Error("TEST_DATABASE_URL deve apontar para o banco isolado agenda_test.");
  }

  const pool = new Pool({ connectionString, max: 5, connectionTimeoutMillis: 2000 });
  try {
    const identity = await pool.query("SELECT current_database() AS name");
    if (identity.rows[0].name !== "agenda_test") {
      throw new Error("A conexão não está usando o banco isolado agenda_test.");
    }
    const env = { ...process.env, DATABASE_URL: connectionString };
    await execute(process.execPath, ["dist/db/cli.js", "migrate"], { env });
    await execute(process.execPath, ["dist/db/cli.js", "seed"], { env });
    return pool;
  } catch (error) {
    await pool.end();
    throw error;
  }
}

module.exports = { prepareTestDatabase };
