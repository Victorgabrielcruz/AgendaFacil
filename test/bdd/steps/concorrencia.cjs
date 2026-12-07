const assert = require("node:assert/strict");
const { Then, When } = require("@cucumber/cucumber");
const {
  bookingRequest, confirmedBooking, recordObservation, storedAppointments, submitBooking,
} = require("../helpers/reservas.cjs");

When("envio simultaneamente estes pedidos", async function (table) {
  const requests = table.hashes().map((row) => bookingRequest(row.serviço, row.início, row.cliente));
  assert.equal(requests.length, 2);
  this.concurrentResponses = await Promise.all(requests.map((input) => submitBooking(this, input)));
});

Then("recebo um HTTP 201 e um HTTP 409, com uma única reserva ativa no banco", async function () {
  const statuses = this.concurrentResponses.map((response) => response.status).sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);
  const winner = confirmedBooking(this.concurrentResponses.find((response) => response.status === 201));
  const conflict = this.concurrentResponses.find((response) => response.status === 409);
  assert.equal(conflict.body.error.code, "SLOT_CONFLICT");
  const rows = await storedAppointments(this);
  assert.deepEqual(rows, [winner]);
  await recordObservation(this, "corrida por intervalos sobrepostos", {
    statuses, conflict: conflict.body.error.code, activeRows: rows.length, winner,
  });
});
