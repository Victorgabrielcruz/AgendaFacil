import assert from "node:assert/strict";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { endpoints, measurementPlan, validateRunId } from "./plan.mjs";

const metrics = ["meanMs", "p95Ms", "rps", "errorPercent"];
const metricLabels = { meanMs: "Média (ms)", p95Ms: "p95 (ms)", rps: "RPS", errorPercent: "Erros (%)" };

export function median(values) {
  assert.ok(values.length && values.every(Number.isFinite), "Mediana exige valores numéricos.");
  const sorted = values.slice().sort((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
}

function valuesFor(round) {
  const { summary } = round.measured;
  for (const field of ["meanMs", "p95Ms", "rps", "operationErrorRate"]) {
    assert.ok(Number.isFinite(summary[field]) && summary[field] >= 0, "Métrica inválida: " + field);
  }
  assert.ok(Number.isInteger(summary.requests) && summary.requests > 0);
  assert.ok([summary.operationErrors, summary.successfulOperations].every((value) => Number.isInteger(value) && value >= 0));
  assert.equal(summary.operationErrors + summary.successfulOperations, summary.requests);
  assert.equal(summary.exhausted, 0);
  assert.ok(Math.abs(summary.operationErrorRate - summary.operationErrors / summary.requests) < 1e-8);
  return { meanMs: summary.meanMs, p95Ms: summary.p95Ms, rps: summary.rps, errorPercent: summary.operationErrorRate * 100 };
}

export function analyzeRounds(rounds, metadata) {
  assert.equal(metadata.scope, "full", "A consolidação exige uma execução full.");
  assert.ok(["official", "preflight"].includes(metadata.kind), "Tipo de execução inválido.");
  assert.match(metadata.fingerprint, /^[0-9a-f]{64}$/);
  if (metadata.kind === "official") assert.match(metadata.sha, /^[0-9a-f]{40}$/);

  const expected = measurementPlan({ suite: "full", kind: metadata.kind });
  assert.equal(rounds.length, expected.length, "São necessárias 36 rodadas medidas.");
  const byId = new Map(rounds.map((row) => [row.id, row]));
  assert.equal(byId.size, expected.length, "Rodada duplicada.");
  const checksums = new Map();

  const individual = expected.map((spec) => {
    const round = byId.get(spec.id);
    assert.ok(round, "Falta " + spec.id);
    for (const field of ["endpoint", "condition", "repetition", "vus", "seconds", "warmupSeconds"]) {
      assert.equal(round[field], spec[field], spec.id + " tem " + field + " divergente.");
    }
    for (const field of ["kind", "sha", "fingerprint"]) assert.equal(round[field], metadata[field]);
    const { measured, warmup } = round;
    for (const field of ["seedChecksum", "datasetChecksum"]) {
      assert.match(measured[field], /^[0-9a-f]{64}$/);
      assert.equal(measured[field], warmup[field], "Reset diferente após aquecimento em " + spec.id);
    }

    const checksum = measured.seedChecksum + ":" + measured.datasetChecksum;
    if (checksums.has(spec.endpoint)) {
      assert.equal(checksums.get(spec.endpoint), checksum, "Fixtures diferentes nas rodadas de " + spec.endpoint);
    } else {
      checksums.set(spec.endpoint, checksum);
    }

    return {
      ...spec,
      ...valuesFor(round),
      raw: spec.id + "/measured/raw.ndjson.gz",
      summary: spec.id + "/measured/summary.json",
      checksum: measured.seedChecksum,
      datasetChecksum: measured.datasetChecksum,
      requests: measured.summary.requests,
      operationErrors: measured.summary.operationErrors,
      semanticErrors: measured.summary.semanticErrors,
      writes: measured.writes,
    };
  });
  const comparisons = Object.keys(endpoints).flatMap((endpoint) =>
    metrics.map((metric) => {
      const get = (condition) => individual.filter((row) => row.endpoint === endpoint && row.condition === condition).map((r) => r[metric]);
      const a = median(get("A"));
      const b = median(get("B"));
      return { endpoint, metric, a, b, delta: b - a, relativePercent: a === 0 ? null : (b - a) / a * 100 };
    }),
  );
  return { individual, comparisons };
}

function csv(columns, rows) {
  const field = (value) => '"' + String(value ?? "").replaceAll('"', '""') + '"';
  return [columns.join(","), ...rows.map((row) => columns.map((key) => field(row[key])).join(","))].join("\n") + "\n";
}

function markdown(metadata, comparisons, individual) {
  const fixed = (value) => value === null ? "—" : value.toFixed(3);
  const methods = [
    "# Comparação A/B — " + metadata.run,
    "",
    metadata.kind === "preflight" ? "**Ensaio técnico com duração reduzida.**" : "**Medição oficial.**",
    "",
    "- SHA " + (metadata.sha ?? "não informado"),
    "- Impressão SHA-256 " + metadata.fingerprint,
    "- Máquina " + (metadata.machine ?? "ambiente de ensaio"),
    "- Operadores " + (metadata.operators ?? "ensaio"),
    "",
    "A usa 10 VUs e B usa 30 VUs. Cada célula resume a mediana de três rodadas. O p95 parte do percentil de cada rodada, preservado na tabela individual. RPS vem de http_reqs e a taxa de erros considera HTTP e conteúdo. O aquecimento tem arquivos separados.",
    "",
    "| Endpoint | Métrica | Mediana A | Mediana B | B − A | Variação relativa (%) |",
    "| --- | --- | --- | --- | --- | --- |",
    ...comparisons.map(({ endpoint, metric, a, b, delta, relativePercent }) =>
      "| " + endpoint + " | " + metricLabels[metric] + " | " + [a, b, delta, relativePercent].map(fixed).join(" | ") + " |"),
    "",
    "## Rodadas e dados brutos",
    "",
    "| Rodada | Média (ms) | p95 (ms) | RPS | Erros (%) | Bruto | Resumo |",
    "| --- | --- | --- | --- | --- | --- | --- |",
    ...individual.map((row) => "| " + row.id + " | " + metrics.map((metric) => fixed(row[metric])).join(" | ")
      + " | [NDJSON compactado](" + row.raw + ") | [JSON](" + row.summary + ") |"),
  ];
  return methods.join("\n") + "\n";
}

async function main() {
  const { values } = parseArgs({
    options: { run: { type: "string" }, preflight: { type: "boolean", default: false } },
  });
  const root = path.resolve(process.env.PERF_OUTPUT_DIR ?? "perf-results", validateRunId(values.run));
  const metadata = JSON.parse(await readFile(path.join(root, "run.json"), "utf8"));
  assert.equal(metadata.run, values.run);
  assert.equal(metadata.kind, values.preflight ? "preflight" : "official",
    "Use --preflight somente para consolidar uma execução técnica.");
  const entries = (await readdir(root, { withFileTypes: true })).filter((item) => item.isDirectory());
  const rounds = await Promise.all(entries.map(async (entry) => {
    const directory = path.join(root, entry.name);
    const round = JSON.parse(await readFile(path.join(directory, "round.json"), "utf8"));
    assert.equal(round.id, entry.name);
    for (const phase of ["warmup", "measured"]) {
      for (const file of ["raw.ndjson.gz", "summary.json", "k6.log"]) {
        assert.ok((await stat(path.join(directory, phase, file))).size > 0, "Arquivo ausente ou vazio: " + file);
      }
      const summary = JSON.parse(await readFile(path.join(directory, phase, "summary.json"), "utf8"));
      assert.deepEqual(summary, round[phase].summary);
    }
    return round;
  }));

  const { individual, comparisons } = analyzeRounds(rounds, metadata);
  const individualColumns = ["id", "endpoint", "condition", "repetition", "vus", "seconds", ...metrics,
    "requests", "operationErrors", "semanticErrors", "writes", "checksum", "datasetChecksum", "raw", "summary"];
  const comparisonColumns = ["endpoint", "metric", "a", "b", "delta", "relativePercent"];
  await writeFile(path.join(root, "rodadas.csv"), csv(individualColumns, individual));
  await writeFile(path.join(root, "comparacao.csv"), csv(comparisonColumns, comparisons));
  await writeFile(path.join(root, "comparacao.md"), markdown(metadata, comparisons, individual));
  console.log("Consolidadas " + individual.length + " rodadas e " + comparisons.length + " comparações em " + root);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
