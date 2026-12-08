const { expect, test } = require("@jest/globals");
const {
  withFaultHarness, createBooking, isBookingSlotAvailable, readAppointments, recordEvidence,
} = require("../support/fault-harness.cjs");

test("G01 confirma uma reserva via HTTP e permite a leitura por outra conexão", async () => {
  await withFaultHarness(async ({ url, reader, connections }) => {
    const before = await readAppointments(reader);
    const slotBefore = await isBookingSlotAvailable(url);
    expect(before).toEqual([]);
    expect(slotBefore).toBe(true);

    const creation = await createBooking(url);
    const after = await readAppointments(reader);
    const slotAfter = await isBookingSlotAvailable(url);
    expect(creation).toMatchObject({ status: 201, body: { status: "CONFIRMED", cancelledAt: null } });
    expect(creation.location).toBe("/appointments/" + creation.body.id);
    expect(after).toEqual([{ id: creation.body.id, status: "CONFIRMED", cancelledAt: null }]);
    expect(slotAfter).toBe(false);
    expect(connections.writerPids).toHaveLength(1);
    expect(connections.writerPids).not.toContain(connections.readerPid);
    recordEvidence("G01", { connections, http: creation.status, location: creation.location, before, after, slotBefore, slotAfter });
  });
});
