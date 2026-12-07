const { once } = require("node:events");
const { afterAll, beforeAll, beforeEach, expect, test } = require("@jest/globals");
const { createApp } = require("../../dist/app.js");
const { withTransaction } = require("../../dist/db/transaction.js");
const { prepareTestDatabase } = require("../support/database.cjs");

const fixedClock = () => new Date("2026-12-07T08:00:00-03:00");
const booking = {
  serviceId: "barba",
  customerName: "Cliente A",
  customerPhone: "+5500000000001",
  startsAt: "2026-12-08T10:00:00-03:00",
};
const overlappingBooking = {
  serviceId: "corte",
  customerName: "Cliente B",
  customerPhone: "+5500000000002",
  startsAt: "2026-12-08T10:30:00-03:00",
};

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

async function withApi(scenario, options = {}) {
  const server = createApp(pool, { clock: fixedClock, ...options }).listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    return await scenario(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function postRaw(baseUrl, body, contentType = "application/json") {
  const response = await fetch(`${baseUrl}/appointments`, {
    method: "POST",
    headers: { "content-type": contentType },
    body,
    signal: AbortSignal.timeout(4000),
  });
  return { status: response.status, location: response.headers.get("location"), body: await response.json() };
}

function post(baseUrl, input) {
  return postRaw(baseUrl, JSON.stringify(input));
}

async function storedAppointments() {
  return (await pool.query("SELECT id, status, customer_name FROM appointments")).rows;
}

function waitForGate(promise) {
  const signal = AbortSignal.timeout(2500);
  const timeout = new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(new Error("A sincronização do teste não ocorreu.")), { once: true });
  });
  return Promise.race([promise, timeout]);
}

function isConflictQuery(sql) {
  return sql.includes("AS overlapping");
}

test("retorna 201 e Location depois do COMMIT e restaura o timeout anterior", async () => {
  const insertDone = Promise.withResolvers();
  const allowCommit = Promise.withResolvers();
  const runInTransaction = (work) => withTransaction(pool, async (client) => {
    await client.query("SET LOCAL statement_timeout = '5s'");
    const row = await work(client);
    const timeout = await client.query("SHOW statement_timeout");
    expect(timeout.rows[0].statement_timeout).toBe("5s");
    insertDone.resolve();
    await waitForGate(allowCommit.promise);
    return row;
  });

  await withApi(async (url) => {
    let responseReceived = false;
    const pending = post(url, booking).then((response) => {
      responseReceived = true;
      return response;
    });
    try {
      await waitForGate(Promise.race([
        insertDone.promise,
        pending.then(() => { throw new Error("A resposta chegou antes do COMMIT."); }),
      ]));
      expect(await storedAppointments()).toEqual([]);
      expect(responseReceived).toBe(false);
    } finally {
      allowCommit.resolve();
    }

    const success = await pending;
    expect(success.status).toBe(201);
    expect(success.body).toMatchObject({
      id: expect.stringMatching(/^[0-9a-f-]{36}$/),
      serviceId: "barba",
      customerName: "Cliente A",
      customerPhone: "+5500000000001",
      startsAt: "2026-12-08T13:00:00.000Z",
      endsAt: "2026-12-08T13:45:00.000Z",
      status: "CONFIRMED",
      createdAt: expect.any(String),
      cancelledAt: null,
    });
    expect(success.location).toBe(`/appointments/${success.body.id}`);
    expect(await storedAppointments()).toEqual([
      { id: success.body.id, status: "CONFIRMED", customer_name: "Cliente A" },
    ]);
  }, { runInTransaction });
});

async function expectOneWinner(results) {
  expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
  const winner = results.find((result) => result.status === 201);
  const conflict = results.find((result) => result.status === 409);
  expect(conflict.body.error.code).toBe("SLOT_CONFLICT");
  expect(await storedAppointments()).toEqual([
    { id: winner.body.id, status: "CONFIRMED", customer_name: winner.body.customerName },
  ]);
}

test("duas requisições reais parcialmente sobrepostas obtêm 201 e 409", async () => {
  await withApi(async (url) => {
    await expectOneWinner(await Promise.all([post(url, booking), post(url, overlappingBooking)]));
  });
});

test("o GiST barra uma das duas escritas mesmo após duas pré-consultas livres", async () => {
  const bothChecked = Promise.withResolvers();
  const firstWritten = Promise.withResolvers();
  const prechecks = [];
  const databaseFailures = [];
  let aWriteStarted = false;
  const runInTransaction = (work) => withTransaction(pool, (client) => work({
    async query(sql, parameters) {
      if (sql.includes("INSERT INTO appointments")) {
        if (!aWriteStarted) {
          aWriteStarted = true;
          const result = await client.query(sql, parameters);
          firstWritten.resolve();
          return result;
        }
        await waitForGate(firstWritten.promise);
        try {
          return await client.query(sql, parameters);
        } catch (error) {
          databaseFailures.push({ code: error.code, constraint: error.constraint });
          throw error;
        }
      }

      const result = await client.query(sql, parameters);
      if (isConflictQuery(sql)) {
        prechecks.push({ pid: client.processID, overlapping: result.rows[0].overlapping });
        if (prechecks.length === 2) bothChecked.resolve();
        await waitForGate(bothChecked.promise);
      }
      return result;
    },
  }));

  await withApi(async (url) => {
    await expectOneWinner(await Promise.all([post(url, booking), post(url, overlappingBooking)]));
    expect(prechecks.map(({ overlapping }) => overlapping)).toEqual([false, false]);
    expect(new Set(prechecks.map(({ pid }) => pid)).size).toBe(2);
    expect(databaseFailures).toEqual([{ code: "23P01", constraint: "appointments_no_active_overlap" }]);
  }, { runInTransaction });
});

test("rejeita um conflito já visível na consulta e libera o início adjacente", async () => {
  await withApi(async (url) => {
    expect((await post(url, booking)).status).toBe(201);
    const occupied = await post(url, overlappingBooking);
    expect(occupied).toMatchObject({ status: 409, body: { error: { code: "SLOT_CONFLICT" } } });
    expect((await post(url, { ...overlappingBooking, startsAt: "2026-12-08T10:45:00-03:00" })).status).toBe(201);
    expect(await storedAppointments()).toHaveLength(2);
  });
});

test("revalida o relógio imediatamente antes da gravação", async () => {
  let reads = 0;
  await withApi(async (url) => {
    const result = await post(url, booking);
    expect(result).toMatchObject({ status: 422, body: { error: { code: "APPOINTMENT_IN_PAST" } } });
    expect(await storedAppointments()).toEqual([]);
  }, { clock: () => reads++ === 0 ? fixedClock() : new Date(booking.startsAt) });
});

test("limita a pré-consulta no servidor e retorna 503 sem gravar", async () => {
  let sqlState;
  const runInTransaction = (work) => withTransaction(pool, (client) => work({
    async query(sql, parameters) {
      if (isConflictQuery(sql)) {
        try {
          await client.query("SELECT pg_sleep(1)");
        } catch (error) {
          sqlState = error.code;
          throw error;
        }
      }
      return client.query(sql, parameters);
    },
  }));

  await withApi(async (url) => {
    const result = await post(url, booking);
    expect(result).toMatchObject({ status: 503, body: { error: { code: "CONFLICT_CHECK_TIMEOUT" } } });
    expect(sqlState).toBe("57014");
    expect(await storedAppointments()).toEqual([]);
  }, { runInTransaction });
});

test("repete a transação após um SQLSTATE 40P01 e confirma uma única reserva", async () => {
  let attempts = 0;
  const runInTransaction = (work) => withTransaction(pool, (client) => {
    attempts++;
    if (attempts > 1) return work(client);
    return work({
      async query(sql, parameters) {
        const result = await client.query(sql, parameters);
        if (sql.includes("INSERT INTO appointments")) {
          await client.query("DO $$ BEGIN RAISE EXCEPTION 'teste de retry' USING ERRCODE = '40P01'; END $$");
        }
        return result;
      },
    });
  });

  await withApi(async (url) => {
    const result = await post(url, booking);
    expect(result.status).toBe(201);
    expect(attempts).toBe(2);
    expect(await storedAppointments()).toEqual([
      { id: result.body.id, status: "CONFIRMED", customer_name: "Cliente A" },
    ]);
  }, { runInTransaction });
});

test.each([
  ["nome vazio", { customerName: " " }, 422, "INVALID_CUSTOMER_NAME"],
  ["telefone fora do formato", { customerPhone: "5500000000001" }, 422, "INVALID_CUSTOMER_PHONE"],
  ["serviço ausente", { serviceId: undefined }, 422, "INVALID_SERVICE_ID"],
  ["serviço inexistente", { serviceId: "nao-cadastrado" }, 404, "SERVICE_NOT_FOUND"],
  ["horário passado", { startsAt: "2026-12-05T10:00:00-03:00" }, 422, "APPOINTMENT_IN_PAST"],
  ["horário que excede o expediente", { startsAt: "2026-12-08T17:30:00-03:00" }, 422, "OUTSIDE_BUSINESS_HOURS"],
])("rejeita %s sem gravar", async (_name, overrides, status, code) => {
  await withApi(async (url) => {
    const result = await post(url, { ...booking, ...overrides });
    expect(result).toMatchObject({ status, body: { error: { code } } });
    expect(await storedAppointments()).toEqual([]);
  });
});

test.each([
  ["JSON malformado", "{", "application/json", 400, "INVALID_JSON"],
  ["mídia inadequada", "texto", "text/plain", 415, "UNSUPPORTED_MEDIA_TYPE"],
  ["JSON com formato inválido", "42", "application/json", 422, "INVALID_REQUEST"],
])("rejeita %s", async (_name, body, type, status, code) => {
  await withApi(async (url) => {
    const result = await postRaw(url, body, type);
    expect(result).toMatchObject({ status, body: { error: { code } } });
    expect(await storedAppointments()).toEqual([]);
  });
});
