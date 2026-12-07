import type { Queryable } from "../../db/queryable";

type Appointment = {
  id: string;
  serviceId: string;
  customerName: string;
  customerPhone: string;
  startsAt: Date;
  endsAt: Date;
  status: "CONFIRMED" | "CANCELLED";
  createdAt: Date;
  cancelledAt: Date | null;
};

type NewAppointment = Pick<
  Appointment,
  "serviceId" | "customerName" | "customerPhone" | "startsAt" | "endsAt"
>;

export async function hasActiveOverlap(database: Queryable, startsAt: Date, endsAt: Date) {
  const result = await database.query<{ overlapping: boolean }>(`
    SELECT EXISTS (
      SELECT 1
      FROM appointments
      WHERE status = 'CONFIRMED'
        AND tstzrange(starts_at, ends_at, '[)') && tstzrange($1::timestamptz, $2::timestamptz, '[)')
    ) AS overlapping
  `, [startsAt, endsAt]);

  return result.rows[0].overlapping;
}

export async function insertAppointment(database: Queryable, appointment: NewAppointment) {
  const result = await database.query<Appointment>(`
    INSERT INTO appointments (service_id, customer_name, customer_phone, starts_at, ends_at, status)
    VALUES ($1, $2, $3, $4, $5, 'CONFIRMED')
    RETURNING id, service_id AS "serviceId", customer_name AS "customerName",
              customer_phone AS "customerPhone", starts_at AS "startsAt", ends_at AS "endsAt",
              status, created_at AS "createdAt", cancelled_at AS "cancelledAt"
  `, [
    appointment.serviceId,
    appointment.customerName,
    appointment.customerPhone,
    appointment.startsAt,
    appointment.endsAt,
  ]);

  return result.rows[0];
}
