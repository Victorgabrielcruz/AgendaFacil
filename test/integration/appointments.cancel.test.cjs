const { setTimeout: delay } = require("node:timers/promises");
const { afterAll, beforeAll, beforeEach, expect, test } = require("@jest/globals");
const { withTransaction } = require("../../dist/db/transaction.js");
const { prepareTestDatabase } = require("../support/database.cjs");
const { fixedClock, withTestApi } = require("../support/http.cjs");

const booking = {
  serviceId: "barba",
  customerName: "Cliente Fictício",
  customerPhone: "+5500000000001",
  startsAt: "2026-12-08T10:00:00-03:00",
};
const start = new Date(booking.startsAt);
const date = "2026-12-08";
const missingId = "00000000-0000-4000-8000-000000000099";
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

async function request(url, path, options) {
  const response = await fetch(`${url}/appointments${path}`, {
    ...options,
    signal: AbortSignal.timeout(4000),
  });
  return { status: response.status, body: await response.json() };
}

function post(url, body = booking) {
  return request(url, "", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function createBooking(url) {
  const response = await post(url);
  expect(response.status).toBe(201);
  return response.body;
}

function patch(url, id) {
  return request(url, `/${id}/cancel`, { method: "PATCH" });
}

async function hasAvailableStart(url) {
  const availability = await request(url, `/availability?date=${date}&serviceId=barba`);
  expect(availability.status).toBe(200);
  return availability.body.slots.some(({ startsAt }) => startsAt === start.toISOString());
}

async function persistedState(id) {
  const { rows } = await pool.query(`
    SELECT status, cancelled_at AS "cancelledAt"
    FROM appointments
    WHERE id = $1::uuid
  `, [id]);
  return rows[0];
}

test("cancela com 200, preserva o histórico e permite nova reserva no mesmo intervalo", async () => {
  await withTestApi(pool, async (url) => {
    const original = await createBooking(url);
    expect(await persistedState(original.id)).toEqual({ status: "CONFIRMED", cancelledAt: null });
    expect(await hasAvailableStart(url)).toBe(false);
    expect(await post(url)).toMatchObject({ status: 409, body: { error: { code: "SLOT_CONFLICT" } } });

    const cancelled = { ...original, status: "CANCELLED", cancelledAt: fixedClock().toISOString() };
    expect(await patch(url, original.id)).toEqual({ status: 200, body: cancelled });
    expect(await persistedState(original.id)).toEqual({ status: "CANCELLED", cancelledAt: fixedClock() });
    expect(await request(url, `/${original.id}`)).toEqual({ status: 200, body: cancelled });
    expect(await hasAvailableStart(url)).toBe(true);

    const replacement = await post(url, { ...booking, customerName: "Segundo Cliente Fictício" });
    expect(replacement).toMatchObject({
      status: 201,
      body: { status: "CONFIRMED", startsAt: original.startsAt, endsAt: original.endsAt, cancelledAt: null },
    });
    expect(replacement.body.id).not.toBe(original.id);
    expect(await hasAvailableStart(url)).toBe(false);

    const history = await request(url, `?date=${date}`);
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(2);
    expect(history.body.items).toEqual(expect.arrayContaining([cancelled, replacement.body]));
  });
});

test("rejeita cancelamento repetido e mantém o instante original do cancelamento", async () => {
  let now = fixedClock();
  await withTestApi(pool, async (url) => {
    const { id } = await createBooking(url);
    const first = await patch(url, id);
    expect(first).toMatchObject({ status: 200, body: { cancelledAt: now.toISOString() } });

    now = new Date(start.getTime() + 60_000);
    const second = await patch(url, id);
    expect(second).toMatchObject({ status: 409, body: { error: { code: "APPOINTMENT_ALREADY_CANCELLED" } } });
    expect(await persistedState(id)).toEqual({ status: "CANCELLED", cancelledAt: fixedClock() });
  }, { clock: () => now });
});

test.each([0, 60_000])("rejeita cancelamento %i ms depois do início, inclusive no instante exato", async (elapsed) => {
  let now = fixedClock();
  await withTestApi(pool, async (url) => {
    const { id } = await createBooking(url);
    now = new Date(start.getTime() + elapsed);

    const result = await patch(url, id);
    expect(result).toMatchObject({ status: 409, body: { error: { code: "APPOINTMENT_ALREADY_STARTED" } } });
    expect(await persistedState(id)).toEqual({ status: "CONFIRMED", cancelledAt: null });
  }, { clock: () => now });
});

test("aceita cancelamento um milissegundo antes do início", async () => {
  let now = fixedClock();
  await withTestApi(pool, async (url) => {
    const { id } = await createBooking(url);
    now = new Date(start.getTime() - 1);
    const result = await patch(url, id);
    expect(result).toMatchObject({
      status: 200, body: { status: "CANCELLED", cancelledAt: now.toISOString() },
    });
  }, { clock: () => now });
});

test.each([
  [missingId, 404, "APPOINTMENT_NOT_FOUND"],
  ["uuid-invalido", 400, "INVALID_APPOINTMENT_ID"],
])("%s retorna %i com código %s", async (id, status, code) => {
  await withTestApi(pool, async (url) => {
    expect(await patch(url, id)).toMatchObject({ status, body: { error: { code } } });
  });
});

test("duas requisições de cancelamento concorrentes confirmam uma única transição", async () => {
  await withTestApi(pool, async (url) => {
    const { id } = await createBooking(url);
    const results = await Promise.all([patch(url, id), patch(url, id)]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(results.find(({ status }) => status === 409).body.error.code).toBe("APPOINTMENT_ALREADY_CANCELLED");
    expect(await persistedState(id)).toEqual({ status: "CANCELLED", cancelledAt: fixedClock() });
  });
});

async function waitForRowLock(blockerPid) {
  const deadline = Date.now() + 2500;
  do {
    const { rows } = await pool.query(`
      SELECT EXISTS (
        SELECT 1 FROM pg_stat_activity
        WHERE datname = current_database()
          AND $1::integer = ANY (pg_blocking_pids(pid))
      ) AS blocked
    `, [blockerPid]);
    if (rows[0].blocked) return;
    await delay(15);
  } while (Date.now() < deadline);
  throw new Error("A requisição de cancelamento não aguardou o bloqueio da reserva.");
}

test("consulta o relógio após um bloqueio que alcança o instante de início", async () => {
  let now = fixedClock();
  await withTestApi(pool, async (url) => {
    const { id } = await createBooking(url);
    let pending;
    try {
      await withTransaction(pool, async (client) => {
        const { rows: [lock] } = await client.query(
          "SELECT pg_backend_pid() AS pid FROM appointments WHERE id = $1::uuid FOR NO KEY UPDATE",
          [id],
        );
        pending = patch(url, id);
        await waitForRowLock(lock.pid);
        now = start;
      });
      expect(await pending).toMatchObject({
        status: 409, body: { error: { code: "APPOINTMENT_ALREADY_STARTED" } },
      });
      expect(await persistedState(id)).toEqual({ status: "CONFIRMED", cancelledAt: null });
    } finally {
      await pending?.catch(() => {});
    }
  }, { clock: () => now });
});
