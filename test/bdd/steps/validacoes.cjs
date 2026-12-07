const assert = require("node:assert/strict");
const { Given, Then, When } = require("@cucumber/cucumber");
const {
  bookingRequest, confirmedBooking, recordObservation, storedAppointments, submitBooking,
} = require("../helpers/reservas.cjs");

When("envio uma reserva com {string} igual a {string}", async function (field, value) {
  const validRequest = bookingRequest("corte", "2026-12-08T11:00:00-03:00", "Cliente Fictício Validação");
  assert.ok(Object.hasOwn(validRequest, field), "Campo fora do pedido de reserva.");
  this.response = await submitBooking(this, { ...validRequest, [field]: value });
});

Then("o banco de teste não contém reservas", async function () {
  const rows = await storedAppointments(this);
  assert.deepEqual(rows, []);
  await recordObservation(this, "nenhuma reserva gravada", { rowCount: rows.length });
});

Then("a grade não tem horários disponíveis", async function () {
  assert.equal(this.availability.status, 200);
  assert.deepEqual(this.availability.body.slots, []);
  await recordObservation(this, "grade vazia", { status: this.availability.status, date: this.availability.body.date });
});

Then("o corte é confirmado com HTTP 201 e termina às {string}", async function (endsAt) {
  const appointment = confirmedBooking(this.response);
  assert.equal(appointment.serviceId, "corte");
  assert.equal(appointment.endsAt, new Date(endsAt).toISOString());
  const rows = await storedAppointments(this);
  assert.deepEqual(rows, [appointment]);
  await recordObservation(this, "limite do expediente", { status: this.response.status, rows });
});

When("consulto o recurso {string}", async function (path) {
  this.response = await this.request(path);
});

When("solicito o cancelamento do identificador {string}", async function (id) {
  this.response = await this.request("/appointments/" + id + "/cancel", { method: "PATCH" });
});

Then("o banco preserva o primeiro cancelamento", async function () {
  const rows = await storedAppointments(this);
  assert.deepEqual(rows, [this.cancelled]);
  await recordObservation(this, "cancelamento preservado", { rows });
});

Given("que uma reserva previamente confirmada começa em {string}", async function (startsAt) {
  const input = bookingRequest("corte", startsAt, "Cliente Fictício Início");
  const result = await this.database.query(
    "INSERT INTO appointments (service_id, customer_name, customer_phone, starts_at, ends_at, status, created_at) " +
    "VALUES ($1, $2, $3, $4::timestamptz, $4::timestamptz + interval '30 minutes', " +
    "'CONFIRMED', $4::timestamptz - interval '1 day') RETURNING id",
    [input.serviceId, input.customerName, input.customerPhone, input.startsAt],
  );
  [this.original] = await storedAppointments(this);
  assert.equal(this.original.id, result.rows[0].id);
});
