import type { Response } from "express";

export function sendError(
  response: Response,
  status: number,
  code: string,
  message: string,
  details?: { field: string },
) {
  response.status(status).json({ error: { code, message, details } });
}
