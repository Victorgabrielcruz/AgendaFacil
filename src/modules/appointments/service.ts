import { DatabaseError } from "pg";
import type { Queryable } from "../../db/queryable";
import type { RunInTransaction } from "../../db/transaction";
import { findServiceDuration } from "../services/repository";
import type { Clock } from "./clock";
import {
  hasActiveOverlap,
  insertAppointment,
  listAvailableSlots,
  lockAppointmentForCancellation,
  markAppointmentCancelled,
} from "./repository";
import {
  agendaTimeZone,
  AppointmentValidationError,
  assertFutureStart,
  isServiceId,
  validateAppointmentTime,
  validateCustomer,
} from "./rules";

const activeOverlapConstraint = "appointments_no_active_overlap";

type BookingErrorCode =
  | "SERVICE_NOT_FOUND"
  | "SLOT_CONFLICT"
  | "CONFLICT_CHECK_TIMEOUT"
  | "APPOINTMENT_NOT_FOUND"
  | "APPOINTMENT_ALREADY_CANCELLED"
  | "APPOINTMENT_ALREADY_STARTED";

export class BookingError extends Error {
  constructor(public readonly code: BookingErrorCode, message: string) {
    super(message);
    this.name = "BookingError";
  }
}

function slotConflict() {
  return new BookingError("SLOT_CONFLICT", "O horário solicitado não está disponível.");
}

async function checkOverlap(client: Queryable, startsAt: Date, endsAt: Date) {
  const previous = await client.query<{ statement_timeout: string }>("SHOW statement_timeout");
  await client.query("SET LOCAL statement_timeout = '250ms'");

  let overlapping: boolean;
  try {
    overlapping = await hasActiveOverlap(client, startsAt, endsAt);
  } catch (error) {
    if (error instanceof DatabaseError && error.code === "57014") {
      throw new BookingError("CONFLICT_CHECK_TIMEOUT", "A verificação do horário excedeu o limite. Tente novamente.");
    }
    throw error;
  }

  await client.query("SELECT set_config('statement_timeout', $1, true)", [previous.rows[0].statement_timeout]);
  return overlapping;
}

export async function createAppointment(
  input: Record<string, unknown>,
  runInTransaction: RunInTransaction,
  clock: Clock,
) {
  const customer = validateCustomer(input.customerName, input.customerPhone);
  const { serviceId } = input;
  if (!isServiceId(serviceId)) {
    throw new AppointmentValidationError("serviceId", "INVALID_SERVICE_ID", "Informe um identificador de serviço válido.");
  }

  const persist = () => runInTransaction(async (client) => {
    const duration = await findServiceDuration(client, serviceId);
    if (duration === undefined) {
      throw new BookingError("SERVICE_NOT_FOUND", "Serviço não encontrado.");
    }

    const interval = validateAppointmentTime(input.startsAt, duration, clock);
    if (await checkOverlap(client, interval.startsAt, interval.endsAt)) {
      throw slotConflict();
    }

    assertFutureStart(interval.startsAt, clock);
    return insertAppointment(client, { serviceId, ...customer, ...interval });
  });

  try {
    try {
      return await persist();
    } catch (error) {
      // Overlapping GiST inserts may deadlock. Retry the entire rolled-back transaction once.
      if (!(error instanceof DatabaseError) || error.code !== "40P01") throw error;
      return await persist();
    }
  } catch (error) {
    if (error instanceof DatabaseError && error.code === "23P01" && error.constraint === activeOverlapConstraint) {
      throw slotConflict();
    }
    throw error;
  }
}

export async function getAppointmentAvailability(
  database: Queryable,
  date: string,
  serviceId: string,
  clock: Clock,
) {
  const duration = await findServiceDuration(database, serviceId);
  if (duration === undefined) return null;

  const slots = await listAvailableSlots(database, date, duration, clock());
  return { date, serviceId, timeZone: agendaTimeZone, slots };
}

export async function cancelAppointment(id: string, runInTransaction: RunInTransaction, clock: Clock) {
  return runInTransaction(async (transaction) => {
    const appointment = await lockAppointmentForCancellation(transaction, id);
    if (!appointment) {
      throw new BookingError("APPOINTMENT_NOT_FOUND", "Agendamento não encontrado.");
    }
    if (appointment.status === "CANCELLED") {
      throw new BookingError("APPOINTMENT_ALREADY_CANCELLED", "O agendamento já está cancelado.");
    }

    // A wait for the row lock can extend past the scheduled start.
    const cancelledAt = clock();
    if (appointment.startsAt.getTime() <= cancelledAt.getTime()) {
      throw new BookingError("APPOINTMENT_ALREADY_STARTED", "O agendamento já atingiu o horário de início.");
    }

    return markAppointmentCancelled(transaction, id, cancelledAt);
  });
}
