const assert = require("node:assert/strict");
const { Given, Then, When } = require("@cucumber/cucumber");
const {
  bookingRequest, confirmedBooking, recordObservation, storedAppointments, submitBooking,
} = require("../helpers/reservas.cjs");

Given("que confirmei {string} às {string} para {string}", async function (serviceId, startsAt, customerName) {
  const response = await submitBooking(this, bookingRequest(serviceId, startsAt, customerName));
  this.original = confirmedBooking(response);
});

Then("recebo HTTP {int} com o erro {string}", async function (status, code) {
  assert.equal(this.response.status, status, JSON.stringify(this.response.body));
  assert.equal(this.response.body.error?.code, code);
  await recordObservation(this, "resposta de erro", { status, code, details: this.response.body.error.details });
});

Then("somente a reserva original permanece confirmada", async function () {
  const rows = await storedAppointments(this);
  assert.deepEqual(rows, [this.original]);
  await recordObservation(this, "reserva original confirmada", { rows });
});

Then("recebo HTTP 201 para o atendimento adjacente", function () {
  this.adjacent = confirmedBooking(this.response);
  assert.notEqual(this.adjacent.id, this.original.id);
  assert.equal(this.adjacent.startsAt, this.original.endsAt);
});

Then("o banco contém as duas reservas confirmadas, sem interseção", async function () {
  const rows = await storedAppointments(this);
  assert.deepEqual(rows, [this.original, this.adjacent]);
  await recordObservation(this, "adjacência", { statuses: [201, this.response.status], rows });
});

Then("a grade {string} o horário {string}", async function (expectation, startsAt) {
  assert.equal(this.availability.status, 200);
  assert.ok(["inclui", "não inclui"].includes(expectation), "Use uma expectativa válida para a grade.");
  const available = this.availability.body.slots.some((slot) => slot.startsAt === new Date(startsAt).toISOString());
  assert.equal(available, expectation === "inclui");
  await recordObservation(this, "disponibilidade", {
    status: this.availability.status, serviceId: this.availability.body.serviceId, startsAt, available,
  });
});

When("cancelo a reserva original", async function () {
  this.response = await this.request("/appointments/" + this.original.id + "/cancel", { method: "PATCH" });
});

Then("recebo HTTP 200 e o registro cancelado fica no histórico", async function () {
  assert.equal(this.response.status, 200);
  this.cancelled = this.response.body;
  assert.ok(Number.isFinite(Date.parse(this.cancelled.cancelledAt)));
  assert.deepEqual(this.cancelled, {
    ...this.original,
    status: "CANCELLED",
    cancelledAt: this.cancelled.cancelledAt,
  });
  const detail = await this.request("/appointments/" + this.original.id);
  assert.equal(detail.status, 200);
  assert.deepEqual(detail.body, this.cancelled);
  assert.deepEqual(await storedAppointments(this), [this.cancelled]);
  await recordObservation(this, "cancelamento", { status: this.response.status, row: this.cancelled });
});

Then("uma nova reserva é confirmada com HTTP 201 no intervalo liberado", async function () {
  const replacement = confirmedBooking(this.response);
  assert.notEqual(replacement.id, this.original.id);
  assert.equal(replacement.startsAt, this.original.startsAt);
  assert.equal(replacement.endsAt, this.original.endsAt);
  const rows = await storedAppointments(this);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.find(({ id }) => id === this.original.id), this.cancelled);
  assert.deepEqual(rows.find(({ id }) => id === replacement.id), replacement);
  await recordObservation(this, "reagendamento", { status: this.response.status, rows });
});
