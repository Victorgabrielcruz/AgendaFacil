import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, open, readFile, unlink, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { once } from "node:events";
import path from "node:path";
import { promisify } from "node:util";
import { apiUrl, runtimeMetadata, sourceFingerprint, waitForApi, withPerformanceDatabase } from "./environment.mjs";
import { buildFixtures, catalog, freshAnchor, resetFixtures, timeZone } from "./fixtures/dataset.mjs";
import { argumentsForRun, maxIterations, measurementPlan, pacingSeconds, targetCapacity } from "./plan.mjs";

const execute = promisify(execFile);
const writeJson = (file, value) => writeFile(file, JSON.stringify(value, null, 2) + "\n", { flag: "wx" });

async function readOptionalJson(file) {
  try {
    return JSON.parse(await readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function measure(directory, { endpoint, vus, seconds, target, data }) {
  await mkdir(directory, { recursive: true });
  const fixturesPath = path.join(directory, "fixtures.json");
  const summaryPath = path.join(directory, "summary.json");
  await writeJson(fixturesPath, data);
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    K6_NO_USAGE_REPORT: "true",
    PERF_FIXTURES: fixturesPath,
    PERF_SUMMARY: summaryPath,
    PERF_ENDPOINT: endpoint,
    PERF_TARGET: target,
    PERF_PACING: String(pacingSeconds),
    PERF_VUS: String(vus),
    PERF_SECONDS: String(seconds),
  };
  const flags = ["run", "--quiet", "--no-color", "--out", "json=" + path.join(directory, "raw.ndjson.gz"), "perf/scenarios/agenda.js"];
  const startedAt = new Date().toISOString();
  const command = await execute("k6", flags, { env, maxBuffer: 4 * 1024 * 1024 }).catch((error) => error);
  await writeFile(path.join(directory, "k6.log"), (command.stdout ?? "") + (command.stderr ?? ""), { flag: "wx" });
  if (command instanceof Error) {
    throw new Error("Falha ao executar k6 em " + directory + " (" + (command.code ?? command.signal) + ").");
  }
  const summary = JSON.parse(await readFile(summaryPath, "utf8"));
  assert.ok(summary.requests > 0 && Number.isFinite(summary.meanMs) && Number.isFinite(summary.p95Ms));
  assert.equal(summary.exhausted, 0, "Os alvos exclusivos se esgotaram.");
  assert.equal(summary.requests, summary.successfulOperations + summary.operationErrors);
  assert.equal(summary.operationErrors, summary.semanticErrors + summary.httpErrors);
  return { startedAt, finishedAt: new Date().toISOString(), summary };
}

async function stateCounts(database) {
  const { rows: [state] } = await database.query(
    "SELECT count(*)::integer AS total, count(*) FILTER (WHERE status = 'CANCELLED')::integer AS cancelled FROM appointments",
  );
  return state;
}

const localDate = new Intl.DateTimeFormat("en-CA", { timeZone, dateStyle: "short" });
async function verifyWriteTargets(endpoint, data) {
  if (endpoint !== "create" && endpoint !== "cancel") return;
  assert.equal(data.targets.length, targetCapacity);
  const identities = data.targets.map((entry) => endpoint === "create" ? entry.startsAt : entry.id);
  assert.equal(new Set(identities).size, identities.length);
  for (const target of [data.targets[0], data.targets.at(-1)]) {
    if (endpoint === "cancel") {
      const response = await fetch(apiUrl + "/appointments/" + target.id, { signal: AbortSignal.timeout(5000) });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.equal(body.id, target.id);
      assert.equal(body.status, "CONFIRMED");
    } else {
      const params = new URLSearchParams({ date: localDate.format(new Date(target.startsAt)), serviceId: target.serviceId });
      const response = await fetch(apiUrl + "/appointments/availability?" + params, { signal: AbortSignal.timeout(5000) });
      const body = await response.json();
      assert.equal(response.status, 200);
      assert.ok(body.slots.some((slot) => slot.startsAt === target.startsAt && slot.endsAt === target.endsAt));
    }
  }
}

async function executePhase(database, fixtures, descriptor, directory, seconds, strict) {
  const reset = await resetFixtures(database, fixtures, descriptor.endpoint);
  await verifyWriteTargets(descriptor.endpoint, reset.data);
  const before = await stateCounts(database);
  assert.equal(before.total, reset.rows);
  const result = await measure(directory, { ...descriptor, seconds, target: apiUrl, data: reset.data });
  const after = await stateCounts(database);
  const { endpoint } = descriptor;
  const writes = endpoint === "create" ? after.total - before.total
    : endpoint === "cancel" ? after.cancelled - before.cancelled : 0;
  if (strict) {
    assert.equal(result.summary.operationErrors, 0, "O preflight detectou erro HTTP ou de conteúdo.");
    if (endpoint === "create" || endpoint === "cancel") assert.equal(writes, result.summary.successfulOperations);
    else assert.deepEqual(after, before, "Uma consulta alterou o estado.");
  }
  return {
    ...result, seedChecksum: reset.seedChecksum, datasetChecksum: reset.datasetChecksum,
    targets: reset.data.targets?.length ?? 0, before, after, writes,
  };
}

async function runRound(database, fixtures, descriptor, root, kind, metadata) {
  const directory = path.join(root, descriptor.id);
  const file = path.join(directory, "round.json");
  if (await readOptionalJson(file)) {
    console.log("Rodada já registrada: " + descriptor.id);
    return;
  }

  await mkdir(directory);
  console.log("Iniciando " + descriptor.id + " (" + kind + ")");
  const strict = kind === "preflight";
  const warmup = descriptor.warmupSeconds
    ? await executePhase(database, fixtures, descriptor, path.join(directory, "warmup"), descriptor.warmupSeconds, strict)
    : null;
  const measured = await executePhase(database, fixtures, descriptor, path.join(directory, "measured"), descriptor.seconds, strict);
  if (warmup) {
    assert.equal(warmup.seedChecksum, measured.seedChecksum);
    assert.equal(warmup.datasetChecksum, measured.datasetChecksum);
  }
  await writeJson(file, {
    ...descriptor, kind, sha: metadata.sha, fingerprint: metadata.fingerprint, warmup, measured,
  });
  console.log(JSON.stringify({
    round: descriptor.id, vus: descriptor.vus, seconds: descriptor.seconds, checks: measured.summary,
    rows: measured.before.total, targets: measured.targets, writes: measured.writes,
    seedChecksum: measured.seedChecksum, datasetChecksum: measured.datasetChecksum,
  }));
}

async function invalidResponseControl(root) {
  const directory = path.join(root, "invalid-response");
  if (await readOptionalJson(path.join(directory, "control.json"))) return;
  const server = createServer((_request, response) => {
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end('{"items":[]}');
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const result = await measure(directory, {
      endpoint: "services", vus: 1, seconds: 1, data: { catalog },
      target: "http://127.0.0.1:" + server.address().port,
    });
    const summary = result.summary;
    assert.equal(summary.httpErrors, 0);
    assert.equal(summary.nativeHttpFailureRate, 0);
    assert.equal(summary.semanticErrors, summary.requests);
    assert.equal(summary.operationErrorRate, 1);
    await writeJson(path.join(directory, "control.json"), result);
    console.log("Controle semântico HTTP 200: " + JSON.stringify(summary));
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

async function captureRunDatabase(args, rounds, root, database, identity) {
  await waitForApi();
  const existing = await readOptionalJson(path.join(root, "run.json"));
  const { stdout } = await execute("k6", ["version"]);
  const current = {
    run: args.run, kind: args.kind, scope: args.suite, endpoint: args.endpoint ?? null,
    sha: args.sha, fingerprint: await sourceFingerprint(), machine: args.machine ?? null, operators: args.operators ?? null,
    k6: stdout.trim(), postgres: identity.version, database: identity.database, pacingSeconds,
  };
  if (existing) {
    for (const [key, value] of Object.entries(current)) assert.equal(existing[key], value, "Metadado mudou: " + key);
  }
  const metadata = existing ?? {
    ...current, anchor: await freshAnchor(database), startedAt: new Date().toISOString(), runtime: runtimeMetadata(),
  };
  if (!existing) await writeJson(path.join(root, "run.json"), metadata);

  const fixtures = await buildFixtures(database, metadata.anchor);
  for (const round of rounds) await runRound(database, fixtures, round, root, args.kind, metadata);
  if (args.suite === "smoke") await invalidResponseControl(root);
  console.log("Resultados locais em " + root);
}

async function main() {
  const args = argumentsForRun(process.argv.slice(2));
  const rounds = measurementPlan(args);
  for (const { vus, seconds, warmupSeconds } of rounds) {
    assert.ok(maxIterations(vus, Math.max(seconds, warmupSeconds)) <= targetCapacity, "Capacidade insuficiente.");
  }
  if (args.plan) {
    console.log(JSON.stringify({ kind: args.kind, suite: args.suite, pacingSeconds, targetCapacity, rounds }, null, 2));
    return;
  }

  const root = path.resolve(process.env.PERF_OUTPUT_DIR ?? "perf-results", args.run);
  await mkdir(root, { recursive: true });
  const lockPath = path.join(root, ".active");
  const active = await open(lockPath, "wx");
  try {
    await withPerformanceDatabase((database, identity) => captureRunDatabase(args, rounds, root, database, identity));
  } finally {
    await active.close();
    await unlink(lockPath);
  }
}

await main();
