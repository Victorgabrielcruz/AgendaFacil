const { expect, test } = require("@jest/globals");
const {
  withFaultHarness, createBooking, isBookingSlotAvailable, readAppointments, injectDivisionByZero, recordEvidence,
} = require("../support/fault-harness.cjs");

test("F01 reverte o INSERT real ao falhar antes do COMMIT", async () => {
  const trace = {};
  await withFaultHarness(async ({ url, reader, connections }) => {
    expect(await readAppointments(reader)).toEqual([]);
    const response = await createBooking(url);
    const afterRollback = await readAppointments(reader);
    const slotAvailable = await isBookingSlotAvailable(url);

    expect(trace.sqlState).toBe("22012");
    expect(trace.inTransaction).toEqual([{ id: expect.any(String), status: "CONFIRMED", cancelledAt: null }]);
    expect(trace.visibleBeforeFailure).toEqual([]);
    expect(response).toMatchObject({ status: 500, body: { error: { code: "INTERNAL_ERROR" } } });
    expect(response.location).toBeNull();
    expect(afterRollback).toEqual([]);
    expect(slotAvailable).toBe(true);
    recordEvidence("G02", {
      case: "F01", connections, http: response.status, errorCode: response.body.error.code,
      ...trace, afterRollback, slotAvailable,
    });
  }, {
    async afterWork(transaction, inserted, reader) {
      trace.inTransaction = await readAppointments(transaction);
      expect(trace.inTransaction[0]?.id).toBe(inserted.id);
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
