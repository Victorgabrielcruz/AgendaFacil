import { Router } from "express";
import type { Queryable } from "../../db/queryable";
import { createListServicesHandler } from "./controller";

export function createServicesRouter(database: Queryable) {
  const router = Router();
  router.get("/", createListServicesHandler(database));
  return router;
}
