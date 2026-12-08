import assert from "node:assert/strict";
import test from "node:test";
import { argumentsForRun, groups, maxIterations, measurementPlan, targetCapacity } from "../plan.mjs";

test("smoke cobre os seis endpoints uma vez e não mede condições oficiais", () => {
  const args = argumentsForRun(["--suite", "smoke", "--run", "checks"]);
  const rounds = measurementPlan(args);
  assert.equal(args.kind, "preflight");
  assert.equal(rounds.length, 6);
  assert.equal(new Set(rounds.map(({ endpoint }) => endpoint)).size, 6);
  assert.ok(rounds.every(({ vus, seconds, warmupSeconds }) => vus === 1 && seconds === 2 && warmupSeconds === 0));
});

test("full oficial planeja 36 rodadas de 60 s e três grupos de 12", () => {
  const args = argumentsForRun(["--suite", "full", "--plan"]);
  const rounds = measurementPlan(args);
  assert.equal(rounds.length, 36);
  assert.equal(new Set(rounds.map(({ id }) => id)).size, 36);
  for (const group of Object.keys(groups)) {
    const subset = measurementPlan({ ...args, group });
    assert.equal(subset.length, 12);
    assert.ok(subset.every(({ endpoint }) => groups[group].includes(endpoint)));
  }
  for (const { condition, vus, seconds, warmupSeconds } of rounds) {
    assert.equal(vus, condition === "A" ? 10 : 30);
    assert.equal(seconds, 60);
    assert.equal(warmupSeconds, 10);
    assert.ok(maxIterations(vus, seconds) < targetCapacity);
  }
});

test("pair de disponibilidade mantém 10/30 VUs e separa o preflight da demonstração", () => {
  const args = argumentsForRun(["--suite", "pair", "--endpoint", "availability", "--plan"]);
  assert.equal(args.kind, "demonstration");
  const pair = measurementPlan(args);
  assert.deepEqual(pair.map(({ id, vus, seconds }) => [id, vus, seconds]),
    [["availability-A1", 10, 60], ["availability-B1", 30, 60]]);
  const quick = measurementPlan({ ...args, kind: "preflight" });
  assert.ok(quick.every(({ seconds, warmupSeconds }) => seconds === 1 && warmupSeconds === 1));
});

test("execução de 60 s exige SHA e responsáveis e rejeita identificador fora do diretório", () => {
  assert.throws(() => argumentsForRun(["--suite", "full"]), /--sha/);
  assert.throws(() => argumentsForRun(["--run", "../outro"]), /inválido/);
  assert.throws(() => argumentsForRun(["--suite", "pair", "--endpoint", "constructor"]), /endpoint/);
  const valid = argumentsForRun(["--suite", "full", "--sha", "a".repeat(40), "--machine", "PC", "--operators", "Equipe"]);
  assert.equal(valid.kind, "official");
});
