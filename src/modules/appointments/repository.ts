import type { Queryable } from "../../db/queryable";
import { agendaTimeZone, closingMinute, openingMinute, slotMinutes } from "./rules";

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

type AppointmentPage = {
  date?: string;
  limit: number;
  offset: number;
};

const appointmentColumns = `
  id, service_id AS "serviceId", customer_name AS "customerName",
  customer_phone AS "customerPhone", starts_at AS "startsAt", ends_at AS "endsAt",
  status, created_at AS "createdAt", cancelled_at AS "cancelledAt"
`;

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
    RETURNING ${appointmentColumns}
  `, [
    appointment.serviceId,
    appointment.customerName,
    appointment.customerPhone,
    appointment.startsAt,
    appointment.endsAt,
  ]);

  return result.rows[0];
}

export async function listAppointments(database: Queryable, page: AppointmentPage) {
  const result = await database.query<Appointment>(`
    SELECT ${appointmentColumns}
    FROM appointments
    WHERE $1::date IS NULL
       OR (starts_at >= ($1::date::timestamp AT TIME ZONE $2)
           AND starts_at < (($1::date + 1)::timestamp AT TIME ZONE $2))
    ORDER BY starts_at, id
    LIMIT $3::int OFFSET $4::bigint
  `, [page.date ?? null, agendaTimeZone, page.limit, page.offset]);

  return result.rows;
}

export async function findAppointment(database: Queryable, id: string) {
  const result = await database.query<Appointment>(`
    SELECT ${appointmentColumns}
    FROM appointments
    WHERE id = $1::uuid
  `, [id]);

  return result.rows[0];
}

export async function lockAppointmentForCancellation(transaction: Queryable, id: string) {
  const result = await transaction.query<Pick<Appointment, "status" | "startsAt">>(`
    SELECT status, starts_at AS "startsAt"
    FROM appointments
    WHERE id = $1::uuid
    FOR NO KEY UPDATE
  `, [id]);
  return result.rows[0];
}

export async function markAppointmentCancelled(transaction: Queryable, id: string, cancelledAt: Date) {
  const result = await transaction.query<Appointment>(`
    UPDATE appointments
    SET status = 'CANCELLED', cancelled_at = $2::timestamptz
    WHERE id = $1::uuid
    RETURNING ${appointmentColumns}
  `, [id, cancelledAt]);
  return result.rows[0];
}

export async function listAvailableSlots(
  database: Queryable,
  date: string,
  durationMinutes: number,
  now: Date,
) {
  const result = await database.query<{ startsAt: Date; endsAt: Date }>(`
    WITH grid AS (
      SELECT local_start AT TIME ZONE $2 AS starts_at,
             ($1::date + make_interval(mins => $4::int)) AT TIME ZONE $2 AS closes_at
      FROM generate_series(
        $1::date + make_interval(mins => $3::int),
        $1::date + make_interval(mins => $4::int - $5::int),
        make_interval(mins => $6::int)
      ) AS times(local_start)
      WHERE EXTRACT(ISODOW FROM $1::date) <> 7
    ),
    slots AS (
      SELECT starts_at, starts_at + make_interval(mins => $5::int) AS ends_at, closes_at
      FROM grid
      WHERE starts_at > $7::timestamptz
    )
    SELECT slot.starts_at AS "startsAt", slot.ends_at AS "endsAt"
    FROM slots AS slot
    WHERE slot.ends_at <= slot.closes_at
      AND NOT EXISTS (
        SELECT 1
        FROM appointments AS active
        WHERE active.status = 'CONFIRMED'
          AND tstzrange(active.starts_at, active.ends_at, '[)')
              && tstzrange(slot.starts_at, slot.ends_at, '[)')
      )
    ORDER BY slot.starts_at
  `, [date, agendaTimeZone, openingMinute, closingMinute, durationMinutes, slotMinutes, now]);

  return result.rows;
}
