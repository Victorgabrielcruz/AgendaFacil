import type { Queryable } from "../../db/queryable";

type ServiceRow = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
};

export async function listServices(database: Queryable) {
  const result = await database.query<ServiceRow>(`
    SELECT id, name, description, price_cents AS "priceCents",
           duration_minutes AS "durationMinutes"
    FROM services
    ORDER BY id
  `);

  return result.rows;
}

export async function findServiceDuration(database: Queryable, serviceId: string) {
  const result = await database.query<{ durationMinutes: number }>(
    'SELECT duration_minutes AS "durationMinutes" FROM services WHERE id = $1',
    [serviceId],
  );
  return result.rows[0]?.durationMinutes;
}
