import { check, sleep } from "k6";
import execution from "k6/execution";
import http from "k6/http";
import { Counter, Rate } from "k6/metrics";

const data = JSON.parse(open(__ENV.PERF_FIXTURES));
const endpoint = __ENV.PERF_ENDPOINT;
const baseUrl = __ENV.PERF_TARGET;
const pacing = Number(__ENV.PERF_PACING);
const failed = new Rate("operation_errors");
const semantic = new Counter("semantic_errors");
const httpErrors = new Counter("operation_http_errors");
const exhausted = new Counter("fixture_exhausted");

export const options = {
  scenarios: {
    operation: {
      executor: "constant-vus",
      vus: Number(__ENV.PERF_VUS),
      duration: __ENV.PERF_SECONDS + "s",
      gracefulStop: "5s",
    },
  },
  summaryTrendStats: ["avg", "p(95)"],
  systemTags: ["status", "method", "name", "scenario", "error_code"],
};

function sameService(actual, expected) {
  return actual?.id === expected.id && actual.name === expected.name
    && actual.description === expected.description && actual.priceCents === expected.priceCents
    && actual.currency === expected.currency && actual.durationMinutes === expected.durationMinutes;
}

function sameAppointment(actual, expected) {
  return actual?.id === expected.id && actual.serviceId === expected.serviceId
    && actual.startsAt === expected.startsAt && actual.endsAt === expected.endsAt
    && actual.status === expected.status && actual.cancelledAt === expected.cancelledAt;
}

function validAvailability(body) {
  if (body?.date !== data.date || body.serviceId !== data.serviceId || body.timeZone !== data.timeZone
      || !Array.isArray(body.slots) || body.slots.length !== data.expectedCount) return false;
  const starts = body.slots.map((slot) => slot.startsAt);
  return !starts.includes(data.blocked) && starts.includes(data.released) && starts.includes(data.adjacent)
    && new Set(starts).size === starts.length
    && body.slots.every((slot, index) => Date.parse(slot.endsAt) - Date.parse(slot.startsAt) === 1800000
      && (index === 0 || starts[index - 1] < starts[index]));
}

function operation(index) {
  switch (endpoint) {
    case "services":
      return { route: "/services", name: "GET /services", valid: (body) =>
        Array.isArray(body?.items) && body.items.length === data.catalog.length
        && data.catalog.every((item, position) => sameService(body.items[position], item)) };
    case "list":
      return { route: "/appointments?date=" + data.date + "&limit=10&offset=0", name: "GET /appointments", valid: (body) =>
        body?.limit === 10 && body.offset === 0 && Array.isArray(body.items)
        && body.items.length === data.items.length && data.items.every((item, position) => sameAppointment(body.items[position], item)) };
    case "by-id": {
      const target = data.targets[index % data.targets.length];
      return { route: "/appointments/" + target.id, name: "GET /appointments/{id}", valid: (body) => sameAppointment(body, target) };
    }
    case "availability":
      return { route: "/appointments/availability?date=" + data.date + "&serviceId=" + data.serviceId,
        name: "GET /appointments/availability", valid: validAvailability };
    case "create": {
      const target = data.targets[index];
      if (!target) return undefined;
      const { endsAt, ...payload } = target;
      return { method: "POST", route: "/appointments", name: "POST /appointments", payload, expectedStatus: 201,
        valid: (body, response) => typeof body?.id === "string" && body.status === "CONFIRMED"
          && body.cancelledAt === null && body.endsAt === endsAt
          && body.serviceId === payload.serviceId && body.startsAt === payload.startsAt
          && body.customerName === payload.customerName && body.customerPhone === payload.customerPhone
          && response.headers.Location === "/appointments/" + body.id };
    }
    case "cancel": {
      const target = data.targets[index];
      if (!target) return undefined;
      return { method: "PATCH", route: "/appointments/" + target.id + "/cancel", name: "PATCH /appointments/{id}/cancel",
        valid: (body) => sameAppointment(body, { ...target, status: "CANCELLED", cancelledAt: body?.cancelledAt })
          && Number.isFinite(Date.parse(body.cancelledAt)) };
    }
    default:
      throw new Error("Endpoint desconhecido: " + endpoint);
  }
}

function jsonBody(response) {
  try {
    return response.json();
  } catch {
    return null;
  }
}

export default function () {
  const request = operation(execution.scenario.iterationInTest);
  if (!request) {
    exhausted.add(1);
    failed.add(true);
    sleep(pacing);
    return;
  }
  const { method = "GET", route, name, payload, expectedStatus = 200 } = request;
  const response = http.request(method, baseUrl + route, payload ? JSON.stringify(payload) : null, {
    headers: payload ? { "Content-Type": "application/json" } : {},
    redirects: 0,
    timeout: "4s",
    tags: { name },
  });
  const statusOk = response.status === expectedStatus;
  const contentOk = statusOk && request.valid(jsonBody(response), response);
  check(response, { "status esperado": () => statusOk, "conteúdo esperado": () => contentOk });
  failed.add(!statusOk || !contentOk);
  semantic.add(statusOk && !contentOk ? 1 : 0);
  httpErrors.add(statusOk ? 0 : 1);
  sleep(pacing);
}

export function handleSummary(data) {
  const metrics = data.metrics;
  const trend = metrics.http_req_duration?.values ?? {};
  const requests = metrics.http_reqs?.values ?? {};
  const operation = metrics.operation_errors?.values ?? {};
  const summary = {
    requests: requests.count ?? 0,
    rps: requests.rate ?? 0,
    meanMs: trend.avg ?? null,
    p95Ms: trend["p(95)"] ?? null,
    operationErrorRate: operation.rate ?? null,
    operationErrors: operation.passes ?? 0,
    successfulOperations: operation.fails ?? 0,
    httpErrors: metrics.operation_http_errors?.values.count ?? 0,
    nativeHttpFailureRate: metrics.http_req_failed?.values.rate ?? null,
    semanticErrors: metrics.semantic_errors?.values.count ?? 0,
    exhausted: metrics.fixture_exhausted?.values.count ?? 0,
  };
  return { [__ENV.PERF_SUMMARY]: JSON.stringify(summary, null, 2) + "\n", stdout: JSON.stringify(summary) + "\n" };
}
