const { once } = require("node:events");
const { createApp } = require("../../dist/app.js");

const fixedClock = () => new Date("2026-12-07T08:00:00-03:00");

async function startTestApi(pool, options = {}) {
  const server = createApp(pool, { clock: fixedClock, ...options }).listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    baseUrl: "http://127.0.0.1:" + server.address().port,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

async function withTestApi(pool, scenario, options = {}) {
  const api = await startTestApi(pool, options);
  try {
    return await scenario(api.baseUrl);
  } finally {
    await api.close();
  }
}

module.exports = { fixedClock, startTestApi, withTestApi };
