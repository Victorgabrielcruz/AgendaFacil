import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const apiUrl = "http://perf-api:3000";
export const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export async function withPerformanceDatabase(work) {
  const connectionString = process.env.PERF_DATABASE_URL;
  if (!connectionString) throw new Error("Defina PERF_DATABASE_URL antes de iniciar o perfil perf.");
  const url = URL.parse(connectionString);
  if (!url || !["postgres:", "postgresql:"].includes(url.protocol)
      || url.hostname !== "perf-db" || url.pathname !== "/agenda_perf") {
    throw new Error("PERF_DATABASE_URL deve apontar para perf-db/agenda_perf.");
  }
  if (!url.password) throw new Error("A URL de desempenho precisa incluir a senha gerada em PERF_DB_PASSWORD.");
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 5000, statement_timeout: 30000 });
  try {
    await client.connect();
    const { rows: [identity] } = await client.query(
      "SELECT current_database() AS database, current_user AS role, current_setting('server_version') AS version",
    );
    if (identity.database !== "agenda_perf" || identity.role !== "agenda_perf") {
      throw new Error("A sessão de desempenho exige banco e usuário agenda_perf.");
    }
    const { rows: [lock] } = await client.query("SELECT pg_try_advisory_lock($1) AS acquired", [41682023]);
    if (!lock.acquired) throw new Error("Já há uma execução usando este banco de desempenho.");
    return await work(client, identity);
  } finally {
    await client.end();
  }
}

export async function waitForApi() {
  const health = await fetch(apiUrl + "/health", { signal: AbortSignal.timeout(5000) });
  if (!health.ok || (await health.json()).status !== "ok") throw new Error("A API de desempenho não está pronta.");
  const catalog = await fetch(apiUrl + "/services", { signal: AbortSignal.timeout(5000) });
  if (!catalog.ok) throw new Error("O catálogo da API de desempenho está indisponível.");
  return (await catalog.json()).items;
}

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = await Promise.all(entries.map((entry) => {
    const name = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(name) : [name];
  }));
  return files.flat();
}

export async function sourceFingerprint() {
  const files = (await Promise.all(["src", "db", "perf"].map(sourceFiles))).flat();
  files.push("package.json", "package-lock.json", "Dockerfile", "compose.yaml", "tsconfig.json");
  const hashes = await Promise.all(files.sort().map(async (file) => [file, sha256(await readFile(file))]));
  return sha256(JSON.stringify(hashes));
}

export function runtimeMetadata() {
  return {
    node: process.version,
    os: os.platform() + " " + os.release(),
    arch: os.arch(),
    cpu: os.cpus()[0]?.model ?? "indisponível",
    logicalCpusSeen: os.availableParallelism(),
    memorySeenBytes: os.totalmem(),
  };
}
