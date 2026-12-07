const assert = require("node:assert/strict");
const { Then, When } = require("@cucumber/cucumber");
const {
  bookingRequest, confirmedBooking, recordObservation, storedAppointments, submitBooking,
} = require("../helpers/reservas.cjs");

When("agendo {string} às {string} para {string}", async function (serviceId, startsAt, customerName) {
  this.bookingInput = bookingRequest(serviceId, startsAt, customerName);
  this.response = await submitBooking(this, this.bookingInput);
});

Then("recebo HTTP 201 e o endereço da reserva confirmada", async function () {
  this.created = confirmedBooking(this.response);
  const { serviceId, customerName, customerPhone } = this.bookingInput;
  assert.equal(this.created.serviceId, serviceId);
  assert.equal(this.created.customerName, customerName);
  assert.equal(this.created.customerPhone, customerPhone);
  await recordObservation(this, "criação", {
    status: this.response.status,
    location: this.response.headers.get("location"),
  });
});

Then("encontro a mesma reserva no detalhe e na página de {string}", async function (date) {
  const detail = await this.request("/appointments/" + this.created.id);
  const page = await this.request("/appointments?" + new URLSearchParams({ date, limit: 1, offset: 0 }));
  assert.equal(detail.status, 200);
  assert.equal(page.status, 200);
  assert.deepEqual(detail.body, this.created);
  assert.deepEqual(page.body, { items: [this.created], limit: 1, offset: 0 });
  await recordObservation(this, "consultas", { detail: detail.status, page: page.status, id: this.created.id });
});

Then("o banco contém a mesma reserva de {string} a {string}", async function (startsAt, endsAt) {
  assert.equal(this.created.startsAt, new Date(startsAt).toISOString());
  assert.equal(this.created.endsAt, new Date(endsAt).toISOString());
  const rows = await storedAppointments(this);
  assert.deepEqual(rows, [this.created]);
  await recordObservation(this, "persistência", { rows });
});
