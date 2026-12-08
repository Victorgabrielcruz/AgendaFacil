import { parseArgs } from "node:util";

export const endpoints = Object.freeze({
  services: { id: "P01", method: "GET", path: "/services" },
  create: { id: "P02", method: "POST", path: "/appointments" },
  list: { id: "P03", method: "GET", path: "/appointments" },
  "by-id": { id: "P04", method: "GET", path: "/appointments/{id}" },
  cancel: { id: "P05", method: "PATCH", path: "/appointments/{id}/cancel" },
  availability: { id: "P06", method: "GET", path: "/appointments/availability" },
});
export const groups = Object.freeze({
  "catalog-list": ["services", "list"],
  "by-id-availability": ["by-id", "availability"],
  "create-cancel": ["create", "cancel"],
});
export const conditions = Object.freeze({ A: 10, B: 30 });
export const pacingSeconds = 0.5;
export const targetCapacity = 4000;
export const maxIterations = (vus, seconds) => vus * (Math.ceil(seconds / pacingSeconds) + 1);

export function validateRunId(run) {
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(run ?? "")) {
    throw new Error("Identificador --run inválido. Use letras, números, _ ou -.");
  }
  return run;
}

export function argumentsForRun(args) {
  const { values } = parseArgs({
    args,
    options: {
      suite: { type: "string", default: "smoke" },
      endpoint: { type: "string" }, group: { type: "string" }, run: { type: "string" },
      preflight: { type: "boolean", default: false }, plan: { type: "boolean", default: false },
      sha: { type: "string" }, machine: { type: "string" }, operators: { type: "string" },
    },
  });
  const { suite, group, endpoint } = values;
  if (!["smoke", "full", "pair"].includes(suite)) throw new Error("Use --suite smoke, full ou pair.");
  if (suite === "pair" ? !Object.hasOwn(endpoints, endpoint) : endpoint !== undefined) {
    throw new Error("Informe --endpoint válido apenas para --suite pair.");
  }
  if (group !== undefined && (suite !== "full" || !Object.hasOwn(groups, group))) {
    throw new Error("Informe --group válido apenas para --suite full.");
  }

  const kind = suite === "smoke" || values.preflight ? "preflight" : suite === "pair" ? "demonstration" : "official";
  if (values.sha && !/^[0-9a-f]{40}$/i.test(values.sha)) throw new Error("Informe o SHA Git completo em --sha.");
  if (kind !== "preflight" && !values.plan && (!values.sha || !values.machine?.trim() || !values.operators?.trim())) {
    throw new Error("Informe --sha, --machine e --operators para uma execução de 60 s.");
  }
  return {
    ...values, kind, sha: values.sha?.toLowerCase() ?? null,
    run: validateRunId(values.run ?? new Date().toISOString().replace(/[:.]/g, "-")),
  };
}

export function measurementPlan({ suite, kind, endpoint, group }) {
  if (suite === "smoke") {
    return Object.keys(endpoints).map((name) => ({
      id: name + "-S1", endpoint: name, condition: "S", repetition: 1, vus: 1, seconds: 2, warmupSeconds: 0,
    }));
  }
  const candidates = suite === "pair" ? [endpoint] : group ? groups[group] : Object.values(groups).flat();
  const repeats = suite === "pair" ? [1] : [1, 2, 3];
  const seconds = kind === "preflight" ? 1 : 60;
  const warmupSeconds = kind === "preflight" ? 1 : 10;
  return candidates.flatMap((name) => repeats.flatMap((repetition) =>
    Object.entries(conditions).map(([condition, vus]) => ({
      id: name + "-" + condition + repetition,
      endpoint: name, condition, repetition, vus, seconds, warmupSeconds,
    })),
  ));
}
