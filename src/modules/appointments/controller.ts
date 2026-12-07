import type { RequestHandler } from "express";
import type { RunInTransaction } from "../../db/transaction";
import { sendError } from "../../http/errors";
import type { Clock } from "./clock";
import { AppointmentValidationError } from "./rules";
import { BookingError, createAppointment } from "./service";

const statusByCode = {
  SERVICE_NOT_FOUND: 404,
  SLOT_CONFLICT: 409,
  CONFLICT_CHECK_TIMEOUT: 503,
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
