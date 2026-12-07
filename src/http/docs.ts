import { dirname, resolve } from "node:path";
import { Router, static as serveStatic } from "express";

const documentationDirectory = resolve(__dirname, "../../docs");
const swaggerAssets = dirname(require.resolve("swagger-ui-dist/package.json"));

export const documentationRouter = Router();

documentationRouter.get("/openapi.json", (_request, response) => {
  response.sendFile(resolve(documentationDirectory, "openapi.json"));
});

documentationRouter.use("/docs/assets", serveStatic(swaggerAssets, { index: false, redirect: false }));
documentationRouter.use("/docs", serveStatic(resolve(documentationDirectory, "swagger")));
