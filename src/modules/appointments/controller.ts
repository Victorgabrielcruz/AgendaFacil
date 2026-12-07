import type { RequestHandler } from "express";
import type { Queryable } from "../../db/queryable";
import type { RunInTransaction } from "../../db/transaction";
import { sendError } from "../../http/errors";
import type { Clock } from "./clock";
import { findAppointment, listAppointments } from "./repository";
import { AppointmentValidationError, isAppointmentId, isCalendarDate, isServiceId } from "./rules";
import { BookingError, cancelAppointment, createAppointment, getAppointmentAvailability } from "./service";

const statusByCode = {
  SERVICE_NOT_FOUND: 404,
  SLOT_CONFLICT: 409,
  CONFLICT_CHECK_TIMEOUT: 503,
  APPOINTMENT_NOT_FOUND: 404,
  APPOINTMENT_ALREADY_CANCELLED: 409,
  APPOINTMENT_ALREADY_STARTED: 409,
};

export function createPostAppointmentHandler(runInTransaction: RunInTransaction, clock: Clock): RequestHandler {
  return async (request, response) => {
    const body: unknown = request.body;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      sendError(response, 422, "INVALID_REQUEST", "Informe os dados do agendamento em um objeto JSON.");
      return;
    }

    try {
      const appointment = await createAppointment(body as Record<string, unknown>, runInTransaction, clock);
      response.location(`/appointments/${appointment.id}`).status(201).json(appointment);
    } catch (error) {
      if (error instanceof AppointmentValidationError) {
        sendError(response, 422, error.code, error.message, { field: error.field });
        return;
      }
      if (error instanceof BookingError) {
        sendError(response, statusByCode[error.code], error.code, error.message);
        return;
      }
      throw error;
    }
  };
}

function integerParameter(value: unknown, fallback: number) {
  if (value === undefined) return fallback;
  return typeof value === "string" && /^\d+$/.test(value) ? Number(value) : Number.NaN;
}

export function createListAppointmentsHandler(database: Queryable): RequestHandler {
  return async (request, response) => {
    const { date } = request.query;
    if (date !== undefined && !isCalendarDate(date)) {
      sendError(response, 400, "INVALID_DATE", "Informe uma data válida no formato AAAA-MM-DD.", { field: "date" });
      return;
    }

    const limit = integerParameter(request.query.limit, 50);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      sendError(response, 400, "INVALID_LIMIT", "O limite deve ser um inteiro de 1 a 100.", { field: "limit" });
      return;
    }

    const offset = integerParameter(request.query.offset, 0);
    if (!Number.isSafeInteger(offset) || offset < 0) {
      sendError(response, 400, "INVALID_OFFSET", "O deslocamento deve ser um inteiro não negativo.", { field: "offset" });
      return;
    }

    const items = await listAppointments(database, { date, limit, offset });
    response.json({ items, limit, offset });
  };
}

export function createGetAppointmentHandler(database: Queryable): RequestHandler {
  return async (request, response) => {
    const { id } = request.params;
    if (!isAppointmentId(id)) {
      sendError(response, 400, "INVALID_APPOINTMENT_ID", "Informe um UUID válido.", { field: "id" });
      return;
    }

    const appointment = await findAppointment(database, id);
    if (!appointment) {
      sendError(response, 404, "APPOINTMENT_NOT_FOUND", "Agendamento não encontrado.");
      return;
    }

    response.json(appointment);
  };
}

export function createCancelAppointmentHandler(runInTransaction: RunInTransaction, clock: Clock): RequestHandler {
  return async (request, response) => {
    const { id } = request.params;
    if (!isAppointmentId(id)) {
      sendError(response, 400, "INVALID_APPOINTMENT_ID", "Informe um UUID válido.", { field: "id" });
      return;
    }

    try {
      const appointment = await cancelAppointment(id, runInTransaction, clock);
      response.json(appointment);
    } catch (error) {
      if (error instanceof BookingError) {
        sendError(response, statusByCode[error.code], error.code, error.message);
        return;
      }
      throw error;
    }
  };
}

export function createGetAvailabilityHandler(database: Queryable, clock: Clock): RequestHandler {
  return async (request, response) => {
    const { date, serviceId } = request.query;
    if (!isCalendarDate(date)) {
      sendError(response, 400, "INVALID_DATE", "Informe uma data válida no formato AAAA-MM-DD.", { field: "date" });
      return;
    }
    if (!isServiceId(serviceId)) {
      sendError(response, 400, "INVALID_SERVICE_ID", "Informe um identificador de serviço válido.", { field: "serviceId" });
      return;
    }

    const availability = await getAppointmentAvailability(database, date, serviceId, clock);
    if (!availability) {
      sendError(response, 404, "SERVICE_NOT_FOUND", "Serviço não encontrado.");
      return;
    }

    response.json(availability);
  };
}
