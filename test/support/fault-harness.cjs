const assert = require("node:assert/strict");
const { withTransaction } = require("../../dist/db/transaction.js");
const { prepareTestDatabase } = require("./database.cjs");
const { withTestApi } = require("./http.cjs");

const booking = Object.freeze({
  serviceId: "barba",
  customerName: "Cliente Fictício Falhas",
  customerPhone: "+5500000000001",
  startsAt: "2026-12-08T10:00:00-03:00",
});

async function withFaultHarness(scenario, { beforeQuery, afterWork } = {}) {
  const pool = await prepareTestDatabase();
  let reader;
  try {
    await pool.query("TRUNCATE appointments");
    reader = await pool.connect();
    const { rows: [identity] } = await reader.query(
      "SELECT current_database() AS database, pg_backend_pid() AS pid, current_setting('server_version') AS version",
    );
    assert.equal(identity.database, "agenda_test");
    const connections = { database: identity.database, version: identity.version, readerPid: identity.pid, writerPids: [] };

    const runInTransaction = (work) => withTransaction(pool, async (transaction) => {
      const { rows: [{ pid }] } = await transaction.query("SELECT pg_backend_pid() AS pid");
      assert.notEqual(pid, connections.readerPid);
      connections.writerPids.push(pid);

      const database = beforeQuery ? {
        async query(sql, values) {
          await beforeQuery(sql, transaction);
          return transaction.query(sql, values);
        },
      } : transaction;
      const result = await work(database);
      // This callback still runs inside the production transaction, before COMMIT.
      await afterWork?.(transaction, result, reader);
      return result;
    });

    return await withTestApi(pool, (url) => scenario({ url, reader, connections }), { runInTransaction });
  } finally {
    reader?.release();
    await pool.end();
  }
}

async function request(url, path, { method = "GET", data } = {}) {
  const response = await fetch(new URL(path, url), {
    method,
    headers: data === undefined ? undefined : { "content-type": "application/json" },
    body: data === undefined ? undefined : JSON.stringify(data),
    signal: AbortSignal.timeout(4000),
  });
  return { status: response.status, location: response.headers.get("location"), body: await response.json() };
}

function createBooking(url) {
  return request(url, "/appointments", { method: "POST", data: booking });
}

async function isBookingSlotAvailable(url) {
  const params = new URLSearchParams({ date: "2026-12-08", serviceId: booking.serviceId });
  const response = await request(url, "/appointments/availability?" + params);
  assert.equal(response.status, 200);
  const startsAt = new Date(booking.startsAt).toISOString();
  return response.body.slots.some((slot) => slot.startsAt === startsAt);
}

async function readAppointments(database) {
  const { rows } = await database.query(
    'SELECT id, status, cancelled_at AS "cancelledAt" FROM appointments ORDER BY starts_at, id',
  );
  return rows;
}

function injectDivisionByZero(transaction) {
  return transaction.query("SELECT 1 / 0");
}

function recordEvidence(task, data) {
  console.log("FAULT_EVIDENCE " + JSON.stringify({ task, ...data }));
}

module.exports = {
  withFaultHarness, request, createBooking, isBookingSlotAvailable, readAppointments,
  injectDivisionByZero, recordEvidence,
};
