import assert from "node:assert/strict";
import test from "node:test";
import { measurementPlan } from "../plan.mjs";
import { analyzeRounds, median } from "../report.mjs";

const metadata = { scope: "full", kind: "official", sha: "a".repeat(40), fingerprint: "b".repeat(64) };
const seedChecksum = "c".repeat(64);
const datasetChecksum = "d".repeat(64);

function syntheticMatrix() {
  return measurementPlan({ suite: "full", kind: "official" }).map((round) => {
    const multiplier = round.condition === "A" ? 1 : 2;
    const meanMs = round.repetition * 10 * multiplier;
    const operationErrors = round.repetition * multiplier;
    return {
      ...round, kind: metadata.kind, sha: metadata.sha, fingerprint: metadata.fingerprint,
      warmup: { seedChecksum, datasetChecksum },
      measured: {
        seedChecksum, datasetChecksum, writes: 0,
        summary: {
          meanMs, p95Ms: meanMs + 5, rps: 100 * multiplier,
          requests: 100, operationErrorRate: operationErrors / 100,
          operationErrors, successfulOperations: 100 - operationErrors, semanticErrors: operationErrors, exhausted: 0,
        },
      },
    };
  });
}

test("consolida 36 rodadas com medianas e guarda o p95 de cada repetição", () => {
  const { individual, comparisons } = analyzeRounds(syntheticMatrix(), metadata);
  assert.equal(individual.length, 36);
  assert.equal(comparisons.length, 24);
  const services = Object.fromEntries(comparisons.filter((item) => item.endpoint === "services").map((item) => [item.metric, [item.a, item.b]]));
  assert.deepEqual(services, { meanMs: [20, 40], p95Ms: [25, 45], rps: [100, 200], errorPercent: [2, 4] });
  assert.deepEqual(individual.filter((item) => item.endpoint === "services").map((item) => item.p95Ms), [15, 25, 25, 45, 35, 65]);
  assert.equal(median([45, 5, 20]), 20);
});

test("recusa matriz incompleta, rodada duplicada, fixture divergente e SHA misturado", () => {
  const rounds = syntheticMatrix();
  assert.throws(() => analyzeRounds(rounds.slice(1), metadata), /36 rodadas/);
  assert.throws(() => analyzeRounds([rounds[1], ...rounds.slice(1)], metadata), /duplicada/);
  const edited = structuredClone(rounds);
  edited[1].measured.seedChecksum = "e".repeat(64);
  edited[1].warmup.seedChecksum = edited[1].measured.seedChecksum;
  assert.throws(() => analyzeRounds(edited, metadata), /Fixtures diferentes/);
  const mixed = structuredClone(rounds);
  mixed[0].sha = "f".repeat(40);
  assert.throws(() => analyzeRounds(mixed, metadata));
});
