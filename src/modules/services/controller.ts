import type { RequestHandler } from "express";
import type { Queryable } from "../../db/queryable";
import { listServices } from "./repository";

export function createListServicesHandler(database: Queryable): RequestHandler {
  return async (_request, response) => {
    const services = await listServices(database);
    const items = services.map((service) => ({ ...service, currency: "BRL" }));
    response.json({ items });
  };
}
