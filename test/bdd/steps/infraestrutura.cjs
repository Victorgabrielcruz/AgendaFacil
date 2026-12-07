const assert = require("node:assert/strict");
const { Given, Then, When } = require("@cucumber/cucumber");

Given("que a agenda de {string} está vazia", async function (date) {
  const query = new URLSearchParams({ date });
  const response = await this.request("/appointments?" + query);
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.items, []);
});

When("consulto a disponibilidade de {string} em {string}", async function (serviceId, date) {
  const query = new URLSearchParams({ serviceId, date });
  this.availability = await this.request("/appointments/availability?" + query);
});

Then("o primeiro horário livre começa em {string}", function (startsAt) {
  assert.equal(this.availability.status, 200);
  assert.equal(this.availability.body.slots[0]?.startsAt, startsAt);
});

When("reservo esse horário para {string}", async function (customerName) {
  const { serviceId, slots: [slot] } = this.availability.body;
  this.reservation = await this.request("/appointments", {
    method: "POST",
    body: { serviceId, customerName, customerPhone: "+5500000000001", startsAt: slot.startsAt },
  });
});

Then("a reserva é confirmada com HTTP 201", function () {
  assert.equal(this.reservation.status, 201);
  assert.equal(this.reservation.body.status, "CONFIRMED");
});
