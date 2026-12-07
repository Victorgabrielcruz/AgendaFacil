import SwaggerParser from "@apidevtools/swagger-parser";
import { fileURLToPath } from "node:url";

const contract = fileURLToPath(new URL("../docs/openapi.json", import.meta.url));
const api = await SwaggerParser.validate(contract, { resolve: { external: false } });
console.log(`OpenAPI ${api.openapi} validado: ${api.info.title}.`);
