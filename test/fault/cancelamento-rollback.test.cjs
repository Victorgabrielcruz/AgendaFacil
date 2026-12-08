const { expect, test } = require("@jest/globals");
const {
  withFaultHarness, request, createBooking, isBookingSlotAvailable, readAppointments, injectDivisionByZero, recordEvidence,
} = require("../support/fault-harness.cjs");

test("F03 reverte o UPDATE do cancelamento e mantém o intervalo ocupado", async () => {
  const trace = {};
  await withFaultHarness(async ({ url, reader, connections }) => {
    const creation = await createBooking(url);
    expect(creation.status).toBe(201);
    const original = { id: creation.body.id, status: "CONFIRMED", cancelledAt: null };
    const beforeCancellation = await readAppointments(reader);
    expect(beforeCancellation).toEqual([original]);

    const response = await request(url, "/appointments/" + original.id + "/cancel", { method: "PATCH" });
    const afterRollback = await readAppointments(reader);
    const slotAvailable = await isBookingSlotAvailable(url);
    const repeatBooking = await createBooking(url);
    const finalRows = await readAppointments(reader);

    expect(trace.sqlState).toBe("22012");
    expect(trace.inTransaction).toEqual([{ ...original, status: "CANCELLED", cancelledAt: expect.any(Date) }]);
    expect(trace.visibleBeforeFailure).toEqual([original]);
    expect(response).toMatchObject({ status: 500, body: { error: { code: "INTERNAL_ERROR" } } });
    expect(afterRollback).toEqual([original]);
    expect(slotAvailable).toBe(false);
    expect(repeatBooking).toMatchObject({ status: 409, body: { error: { code: "SLOT_CONFLICT" } } });
    expect(finalRows).toEqual([original]);
    recordEvidence("G04", {
      case: "F03", connections, http: response.status, errorCode: response.body.error.code,
      beforeCancellation, ...trace, afterRollback, slotAvailable,
      repeatBooking: { http: repeatBooking.status, errorCode: repeatBooking.body.error.code }, finalRows,
    });
  }, {
    async afterWork(transaction, appointment, reader) {
      if (appointment.status !== "CANCELLED") return;
      trace.inTransaction = await readAppointments(transaction);
      trace.visibleBeforeFailure = await readAppointments(reader);
      try {
        await injectDivisionByZero(transaction);
      } catch (error) {
        trace.sqlState = error.code;
        throw error;
      }
    },
  });
});
