const { setTimeout: wait } = require("node:timers/promises");
const { expect, test } = require("@jest/globals");
const {
  withFaultHarness, createBooking, isBookingSlotAvailable, readAppointments, recordEvidence,
} = require("../support/fault-harness.cjs");

test("F02 cancela a pré-checagem em 250 ms e não dispara INSERT tardio", async () => {
  const trace = { checks: 0, insertAttempts: 0 };
  await withFaultHarness(async ({ url, reader, connections }) => {
    expect(await readAppointments(reader)).toEqual([]);
    const start = performance.now();
    const response = await createBooking(url);
    const httpMs = Math.round(performance.now() - start);
    const immediately = await readAppointments(reader);
    const observationStart = performance.now();
    await wait(1200);
    const later = await readAppointments(reader);
    const observationMs = Math.round(performance.now() - observationStart);
    const slotAvailable = await isBookingSlotAvailable(url);

    expect(trace.checks).toBe(1);
    expect(trace.statementTimeout).toBe("250ms");
    expect(trace.sqlState).toBe("57014");
    expect(trace.insertAttempts).toBe(0);
    expect(response).toMatchObject({ status: 503, body: { error: { code: "CONFLICT_CHECK_TIMEOUT" } } });
    expect(immediately).toEqual([]);
    expect(later).toEqual([]);
    expect(slotAvailable).toBe(true);
    recordEvidence("G03", {
      case: "F02", connections, http: response.status, errorCode: response.body.error.code,
      ...trace, httpMs, observationMs, immediately, later, slotAvailable,
    });
  }, {
    async beforeQuery(sql, transaction) {
      if (/^\s*INSERT\s+INTO\s+appointments\b/i.test(sql)) trace.insertAttempts += 1;
      if (!sql.includes("AS overlapping")) return;

      trace.checks += 1;
      const { rows: [settings] } = await transaction.query("SHOW statement_timeout");
      trace.statementTimeout = settings.statement_timeout;
      const start = performance.now();
      try {
        await transaction.query("SELECT pg_sleep(1)");
      } catch (error) {
        trace.sqlState = error.code;
        throw error;
      } finally {
        trace.queryMs = Math.round(performance.now() - start);
      }
    },
  });
}, 15_000);
