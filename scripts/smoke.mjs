import assert from "node:assert/strict";

const base = new URL(process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:3000");
const calendar = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", dateStyle: "short" });
const tomorrow = Date.now() + 86_400_000;

async function request(path, { method = "GET", data } = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: data ? { "content-type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(5000),
  });
  return response;
}

async function json(path, expectedStatus, options) {
  const response = await request(path, options);
  const body = await response.json();
  const method = options?.method ?? "GET";
  assert.equal(response.status, expectedStatus, `${method} ${path} (${body.error?.code ?? "HTTP"})`);
  return { body, location: response.headers.get("location") };
}

function availabilityPath(serviceId, date) {
  return `/appointments/availability?${new URLSearchParams({ serviceId, date })}`;
}

async function findFreeSlot(serviceId) {
  for (let day = 0; day < 14; day += 1) {
    const date = calendar.format(new Date(tomorrow + day * 86_400_000));
    const path = availabilityPath(serviceId, date);
    const { body } = await json(path, 200);
    assert.equal(body.date, date);
    assert.equal(body.serviceId, serviceId);
    assert.equal(body.timeZone, "America/Sao_Paulo");
    const [slot] = body.slots;
    if (slot) return { date, path, slot };
  }
  throw new Error(`Sem horários livres nas próximas duas semanas para ${serviceId}.`);
}

async function appearsInDailyList(date, appointmentId) {
  const limit = 100;
  for (let offset = 0; ; offset += limit) {
    const query = new URLSearchParams({ date, limit, offset });
    const { body: page } = await json(`/appointments?${query}`, 200);
    assert.equal(page.limit, limit);
    assert.equal(page.offset, offset);
    if (page.items.some(({ id }) => id === appointmentId)) return true;
    if (page.items.length < limit) return false;
  }
}

async function verifyDocs() {
  const { body: spec } = await json("/openapi.json", 200);
  const operations = {
    "/services": ["get"],
    "/appointments": ["get", "post"],
    "/appointments/{id}": ["get"],
    "/appointments/{id}/cancel": ["patch"],
    "/appointments/availability": ["get"],
  };
  assert.equal(spec.openapi, "3.0.3");
  assert.deepEqual(Object.keys(spec.paths).sort(), Object.keys(operations).sort());
  for (const [path, methods] of Object.entries(operations)) {
    for (const method of methods) assert.ok(spec.paths[path][method]?.operationId, `${method} ${path}`);
  }

  const page = await request("/docs/");
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<title>AgendaFácil — Swagger UI<\/title>/);
  for (const path of ["/docs/assets/swagger-ui.css", "/docs/assets/swagger-ui-bundle.js", "/docs/initialize.js"]) {
    const asset = await request(path);
    await asset.body?.cancel();
    assert.equal(asset.status, 200, path);
  }
  console.log("OpenAPI e Swagger UI servidos pela aplicação com as seis operações de negócio.");
}

async function main() {
  const { body: health } = await json("/health", 200);
  assert.equal(health.status, "ok");
  await verifyDocs();

  const { body: catalog } = await json("/services", 200);
  const corte = catalog.items.find(({ id }) => id === "corte");
  assert.equal(corte?.durationMinutes, 30);
  assert.equal(corte?.currency, "BRL");
  console.log("GET /services → 200, catálogo e serviço de 30 minutos encontrados.");

  const { date, path, slot } = await findFreeSlot(corte.id);
  console.log(`GET ${path} → 200, horário livre ${slot.startsAt}.`);
  const input = {
    serviceId: corte.id,
    customerName: "Cliente Fictício Smoke",
    customerPhone: "+5500000000001",
    startsAt: slot.startsAt,
  };
  const { body: booked, location } = await json("/appointments", 201, { method: "POST", data: input });
  const bookingPath = `/appointments/${booked.id}`;
  const cancelPath = `${bookingPath}/cancel`;
  let cancelled = false;

  try {
    assert.equal(location, bookingPath);
    assert.equal(booked.status, "CONFIRMED");
    assert.equal(booked.startsAt, slot.startsAt);
    assert.equal(booked.endsAt, slot.endsAt);
    console.log("POST /appointments → 201, reserva confirmada.");

    assert.ok(await appearsInDailyList(date, booked.id), "A reserva criada deve aparecer na listagem do dia.");
    console.log("GET /appointments → 200, reserva encontrada na listagem do dia.");

    const { body: detail } = await json(bookingPath, 200);
    assert.deepEqual(detail, booked);
    console.log("GET /appointments/{id} → 200, igual à reserva criada.");

    const { body: occupied } = await json(path, 200);
    assert.ok(!occupied.slots.some(({ startsAt }) => startsAt === booked.startsAt));
    const { body: conflict } = await json("/appointments", 409, { method: "POST", data: input });
    assert.equal(conflict.error.code, "SLOT_CONFLICT");

    const { body: released } = await json(cancelPath, 200, { method: "PATCH" });
    cancelled = true;
    assert.equal(released.id, booked.id);
    assert.equal(released.status, "CANCELLED");
    assert.ok(Number.isFinite(Date.parse(released.cancelledAt)));
    console.log("PATCH /appointments/{id}/cancel → 200, reserva cancelada.");

    const { body: history } = await json(bookingPath, 200);
    assert.deepEqual(history, released);
    const { body: free } = await json(path, 200);
    assert.ok(free.slots.some(({ startsAt }) => startsAt === booked.startsAt));
    console.log("Histórico preservado e horário restaurado após cancelamento.");
  } catch (error) {
    if (!cancelled) {
      try {
        await json(cancelPath, 200, { method: "PATCH" });
      } catch (cleanupError) {
        console.error("Falha ao cancelar a reserva fictícia:", cleanupError.message);
      }
    }
    throw error;
  }
}

await main();
