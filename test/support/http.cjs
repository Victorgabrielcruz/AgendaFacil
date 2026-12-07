const { once } = require("node:events");
const { createApp } = require("../../dist/app.js");

const fixedClock = () => new Date("2026-12-07T08:00:00-03:00");

async function withTestApi(pool, scenario, options = {}) {
  const server = createApp(pool, { clock: fixedClock, ...options }).listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    return await scenario(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

module.exports = { fixedClock, withTestApi };
