const {
  AfterAll, Before, BeforeAll, setDefaultTimeout, setWorldConstructor, World,
} = require("@cucumber/cucumber");
const { prepareTestDatabase } = require("../../support/database.cjs");
const { startTestApi } = require("../../support/http.cjs");

const bddClock = () => new Date("2026-12-07T10:00:00-03:00");
let database;
let api;

class AgendaWorld extends World {
  async request(path, { method = "GET", body } = {}) {
    const response = await fetch(new URL(path, this.baseUrl), {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(4000),
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  }
}

setWorldConstructor(AgendaWorld);
setDefaultTimeout(10_000);

BeforeAll(async () => {
  database = await prepareTestDatabase();
  api = await startTestApi(database, { clock: bddClock });
});

Before(async function () {
  await database.query("TRUNCATE appointments");
  this.baseUrl = api.baseUrl;
  this.database = database;
});

AfterAll(async () => {
  try {
    await api?.close();
  } finally {
    await database?.end();
  }
});
