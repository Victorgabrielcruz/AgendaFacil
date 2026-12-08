FROM node:24.19.0-bookworm-slim@sha256:a9f5f7c91a432850b2a8a7797adf5eadb6c733ceed61167806cee7ea7fbc29df AS node-base
WORKDIR /app
COPY package.json package-lock.json ./

FROM node-base AS sources
RUN npm ci
COPY tsconfig.json ./
COPY src ./src

FROM sources AS checks
COPY cucumber.cjs ./
COPY test ./test
COPY db ./db
COPY docs/openapi.json ./docs/openapi.json
COPY docs/swagger ./docs/swagger
COPY scripts ./scripts

FROM grafana/k6:2.0.0@sha256:a33a0cfdc4d2483d6b7a3a22e726a499ff2831a671a49239104cd34a9937523c AS k6-binary

FROM sources AS perf-runner
COPY --from=k6-binary /usr/bin/k6 /usr/local/bin/k6
COPY db ./db
COPY perf ./perf
COPY Dockerfile compose.yaml ./

FROM sources AS build
RUN npm run build

FROM node-base AS runtime
ENV NODE_ENV=production
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY db ./db
COPY docs/openapi.json ./docs/openapi.json
COPY docs/swagger ./docs/swagger
COPY scripts/smoke.mjs ./scripts/smoke.mjs
USER node
EXPOSE 3000
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && exec node dist/server.js"]
