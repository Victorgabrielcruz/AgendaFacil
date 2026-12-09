const { afterAll, beforeAll, beforeEach, expect, test } = require("@jest/globals");
const { prepareTestDatabase } = require("../support/database.cjs");
const { withTestApi } = require("../support/http.cjs");

const firstId = "00000000-0000-4000-8000-000000000001";
const secondId = "00000000-0000-4000-8000-000000000002";
const missingId = "00000000-0000-4000-8000-000000000099";
const cancelledAt = "2026-12-07T12:00:00.000Z";
const day = "2026-12-08";

let pool;

beforeAll(async () => {
  pool = await prepareTestDatabase();
});

beforeEach(async () => {
  await pool.query("TRUNCATE appointments");
});

afterAll(async () => {
  await pool?.end();
});

async function get(baseUrl, path) {
  const response = await fetch(`${baseUrl}/appointments${path}`, { signal: AbortSignal.timeout(4000) });
  return { status: response.status, body: await response.json() };
}

async function addAppointment(startsAt, { id = null, serviceId = "corte", status = "CONFIRMED" } = {}) {
  const { rows } = await pool.query(`
    INSERT INTO appointments (id, service_id, customer_name, customer_phone, starts_at, ends_at, status, cancelled_at)
    SELECT COALESCE($1::uuid, gen_random_uuid()), id, 'Cliente Fictício', '+5500000000001',
           $2::timestamptz, $2::timestamptz + make_interval(mins => duration_minutes), $4,
           CASE WHEN $4 = 'CANCELLED' THEN $5::timestamptz END
    FROM services
    WHERE id = $3
    RETURNING id
  `, [id, startsAt, serviceId, status, cancelledAt]);
  return rows[0].id;
}

function atUtc(time) {
  return `${day}T${time}:00.000Z`;
}

test("retorna uma página vazia com a paginação padrão", async () => {
  await withTestApi(pool, async (url) => {
    expect(await get(url, "")).toEqual({ status: 200, body: { items: [], limit: 50, offset: 0 } });
  });
});

test("filtra pelo dia de São Paulo e ordena por início e UUID antes de paginar", async () => {
  await addAppointment("2026-12-08T13:00:00Z", { id: secondId });
  const after = await addAppointment("2026-12-09T02:30:00Z");
  const before = await addAppointment("2026-12-08T02:30:00Z");
  await addAppointment("2026-12-08T13:00:00Z", { id: firstId, status: "CANCELLED" });
  const midnight = await addAppointment("2026-12-08T03:00:00Z");
  const nextMidnight = await addAppointment("2026-12-09T03:00:00Z");

  await withTestApi(pool, async (url) => {
    const unfiltered = await get(url, "");
    expect(unfiltered.status).toBe(200);
    expect(unfiltered.body.items.map(({ id }) => id)).toEqual([
      before, midnight, firstId, secondId, after, nextMidnight,
    ]);

    const filteredPath = `?date=${day}`;
    const filtered = await get(url, filteredPath);
    expect(filtered.status).toBe(200);
    expect(filtered.body.items.map(({ id }) => id)).toEqual([midnight, firstId, secondId, after]);

    const page = await get(url, `${filteredPath}&limit=2&offset=1`);
    expect(page.status).toBe(200);
    expect(page.body).toMatchObject({
      items: [{ id: firstId, status: "CANCELLED" }, { id: secondId, status: "CONFIRMED" }],
      limit: 2,
      offset: 1,
    });

    expect(await get(url, `${filteredPath}&limit=100&offset=4`)).toEqual({
      status: 200, body: { items: [], limit: 100, offset: 4 },
    });
  });
});

test("retorna todos os dados do agendamento pelo UUID, incluindo o cancelamento", async () => {
  const id = await addAppointment(atUtc("13:00"), { status: "CANCELLED" });
  await withTestApi(pool, async (url) => {
    expect(await get(url, `/${id.toUpperCase()}`)).toEqual({
      status: 200,
      body: {
        id,
        serviceId: "corte",
        customerName: "Cliente Fictício",
        customerPhone: "+5500000000001",
        startsAt: atUtc("13:00"),
        endsAt: atUtc("13:30"),
        status: "CANCELLED",
        createdAt: expect.any(String),
        cancelledAt,
      },
    });
  });
});

test("retorna 404 para um UUID válido que não existe", async () => {
  await withTestApi(pool, async (url) => {
    const result = await get(url, `/${missingId}`);
    expect(result).toMatchObject({ status: 404, body: { error: { code: "APPOINTMENT_NOT_FOUND" } } });
  });
});

test("resolve /availability como rota estática e retorna a grade de 15 minutos", async () => {
  await withTestApi(pool, async (url) => {
    const result = await get(url, `/availability?date=${day}&serviceId=corte`);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ date: day, serviceId: "corte", timeZone: "America/Sao_Paulo" });
    const { slots } = result.body;
    expect(slots).toHaveLength(35);
    expect(slots[0]).toEqual({ startsAt: atUtc("12:00"), endsAt: atUtc("12:30") });
    expect(slots[1]).toEqual({ startsAt: atUtc("12:15"), endsAt: atUtc("12:45") });
    expect(slots.at(-1)).toEqual({ startsAt: atUtc("20:30"), endsAt: atUtc("21:00") });
  });
});

test("bloqueia intervalos confirmados, permite adjacência e considera duração e cancelamento", async () => {
  await addAppointment(atUtc("13:00"), { serviceId: "barba" });
  await addAppointment(atUtc("14:00"), { status: "CANCELLED" });

  await withTestApi(pool, async (url) => {
    const availability = `/availability?date=${day}&serviceId=`;
    const { status, body } = await get(url, `${availability}corte`);
    expect(status).toBe(200);
    const starts = body.slots.map(({ startsAt }) => startsAt);
    expect(starts.slice(0, 5)).toEqual(["12:00", "12:15", "12:30", "13:45", "14:00"].map(atUtc));

    const longer = await get(url, `${availability}barba`);
    expect(longer.status).toBe(200);
    const longerSlots = longer.body.slots;
    expect(longerSlots.map(({ startsAt }) => startsAt).slice(0, 4)).toEqual(
      ["12:00", "12:15", "13:45", "14:00"].map(atUtc),
    );
    expect(longerSlots.at(-1)).toEqual({ startsAt: atUtc("20:15"), endsAt: atUtc("21:00") });
  });
});

test.each(["2026-12-05", "2026-12-13"])("retorna grade vazia em %s, passado ou domingo", async (date) => {
  await withTestApi(pool, async (url) => {
    expect(await get(url, `/availability?date=${date}&serviceId=corte`)).toEqual({
      status: 200, body: { date, serviceId: "corte", timeZone: "America/Sao_Paulo", slots: [] },
    });
  });
});

test("retorna grade vazia quando o dia inteiro está ocupado", async () => {
  for (let hour = 12; hour <= 20; hour++) {
    await addAppointment(atUtc(`${hour}:00`), { serviceId: "combo" });
  }
  await withTestApi(pool, async (url) => {
    const result = await get(url, `/availability?date=${day}&serviceId=corte`);
    expect(result).toMatchObject({ status: 200, body: { slots: [] } });
  });
});

test("exclui horários anteriores e iguais ao instante atual", async () => {
  await withTestApi(pool, async (url) => {
    const result = await get(url, `/availability?date=${day}&serviceId=corte`);
    expect(result.status).toBe(200);
    expect(result.body.slots[0]).toEqual({ startsAt: atUtc("13:15"), endsAt: atUtc("13:45") });
  }, { clock: () => new Date(atUtc("13:00")) });
});

test.each([
  ["?date=2026-02-29", 400, "INVALID_DATE"],
  [`?date=${day}&date=${day}`, 400, "INVALID_DATE"],
  ["?limit=0", 400, "INVALID_LIMIT"],
  ["?limit=101", 400, "INVALID_LIMIT"],
  ["?limit=1.5", 400, "INVALID_LIMIT"],
  ["?offset=-1", 400, "INVALID_OFFSET"],
  ["?offset=9007199254740992", 400, "INVALID_OFFSET"],
  ["/abc", 400, "INVALID_APPOINTMENT_ID"],
  ["/availability?serviceId=corte", 400, "INVALID_DATE"],
  [`/availability?date=${day}`, 400, "INVALID_SERVICE_ID"],
  [`/availability?date=${day}&serviceId=corte&serviceId=barba`, 400, "INVALID_SERVICE_ID"],
  [`/availability?date=${day}&serviceId=desconhecido`, 404, "SERVICE_NOT_FOUND"],
])("%s retorna %i com código %s", async (path, status, code) => {
  await withTestApi(pool, async (url) => {
    expect(await get(url, path)).toMatchObject({ status, body: { error: { code } } });
  });
});

test.each([
  ["GET", "/rota-inexistente"],
  ["DELETE", `/appointments/${firstId}`],
])("%s %s retorna 404 em JSON", async (method, path) => {
  await withTestApi(pool, async (url) => {
    const response = await fetch(`${url}${path}`, { method, signal: AbortSignal.timeout(4000) });
    expect(response.status).toBe(404);
    expect(response.headers.get("content-type")).toMatch(/^application\/json/);
    expect(await response.json()).toEqual({
      error: { code: "NOT_FOUND", message: "Recurso não encontrado." },
    });
  });
});
