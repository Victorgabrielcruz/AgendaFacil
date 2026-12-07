export function readDatabaseUrl(env: NodeJS.ProcessEnv) {
  const databaseUrl = env.DATABASE_URL?.trim();
  const parsedUrl = databaseUrl ? URL.parse(databaseUrl) : null;
  if (!databaseUrl || !parsedUrl || !["postgresql:", "postgres:"].includes(parsedUrl.protocol)) {
    throw new Error("DATABASE_URL must be a PostgreSQL connection URL");
  }

  return databaseUrl;
}

export function readConfig(env: NodeJS.ProcessEnv) {
  const databaseUrl = readDatabaseUrl(env);
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer from 1 to 65535");
  }

  return { databaseUrl, port };
}
