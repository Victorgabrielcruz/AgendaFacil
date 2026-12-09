const assert = require("node:assert/strict");
const { Given, Then, When } = require("@cucumber/cucumber");
const { recordObservation } = require("../helpers/reservas.cjs");

Given("que existem serviços cadastrados", async function () {
  const { rows } = await this.database.query("SELECT id FROM services");
  assert.ok(rows.length > 0);
});

When("consulto o catálogo de serviços", async function () {
  this.catalog = await this.request("/services");
});

Then("recebo o catálogo com os serviços abaixo", async function (table) {
  assert.equal(this.catalog.status, 200);
  const expected = table.hashes().map((row) => ({
    id: row.id,
    name: row.nome,
    description: row.descrição,
    priceCents: Number(row.centavos),
    currency: row.moeda,
    durationMinutes: Number(row.minutos),
  }));
  assert.deepEqual(this.catalog.body.items, expected);
  await recordObservation(this, "catálogo", { status: this.catalog.status, items: this.catalog.body.items });
});
