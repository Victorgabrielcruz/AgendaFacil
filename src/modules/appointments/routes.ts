import { json, Router, type ErrorRequestHandler, type RequestHandler } from "express";
import type { Queryable } from "../../db/queryable";
import type { RunInTransaction } from "../../db/transaction";
import { sendError } from "../../http/errors";
import type { Clock } from "./clock";
import {
  createCancelAppointmentHandler,
  createGetAppointmentHandler,
  createGetAvailabilityHandler,
  createListAppointmentsHandler,
  createPostAppointmentHandler,
} from "./controller";

const requireJson: RequestHandler = (request, response, next) => {
  const mimeType = request.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mimeType !== "application/json") {
    sendError(response, 415, "UNSUPPORTED_MEDIA_TYPE", "Use Content-Type application/json.");
    return;
  }
  next();
};

const handleJsonError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  const status = error && typeof error === "object" && "status" in error ? error.status : undefined;
  switch (status) {
    case 400:
      sendError(response, 400, "INVALID_JSON", "O corpo JSON é inválido.");
      return;
    case 413:
      sendError(response, 413, "PAYLOAD_TOO_LARGE", "O corpo da requisição excede o tamanho permitido.");
      return;
    case 415:
      sendError(response, 415, "UNSUPPORTED_MEDIA_TYPE", "A codificação do JSON não é suportada.");
      return;
    default:
      next(error);
  }
};

export function createAppointmentsRouter(database: Queryable, runInTransaction: RunInTransaction, clock: Clock) {
  const router = Router();
  router.get("/", createListAppointmentsHandler(database));
  router.get("/availability", createGetAvailabilityHandler(database, clock));
  router.get("/:id", createGetAppointmentHandler(database));
  router.post("/", requireJson, json({ strict: false }), createPostAppointmentHandler(runInTransaction, clock));
  router.patch("/:id/cancel", createCancelAppointmentHandler(runInTransaction, clock));
  router.use(handleJsonError);
  return router;
}
