import type { Pool } from "pg";
import type { Queryable } from "./queryable";

export type RunInTransaction = <T>(work: (client: Queryable) => Promise<T>) => Promise<T>;

export async function withTransaction<T>(
  pool: Pick<Pool, "connect">,
  work: (client: Queryable) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  let discardClient = false;

  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      discardClient = true;
    }
    throw error;
  } finally {
    client.release(discardClient);
  }
}
