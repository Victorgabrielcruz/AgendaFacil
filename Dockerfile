FROM node:24.19.0-bookworm-slim@sha256:a9f5f7c91a432850b2a8a7797adf5eadb6c733ceed61167806cee7ea7fbc29df AS node-base
WORKDIR /app
COPY package.json package-lock.json ./

FROM node-base AS sources
RUN npm ci
COPY tsconfig.json ./
COPY src ./src

FROM sources AS checks
COPY test ./test
COPY db ./db

FROM sources AS build
RUN npm run build

FROM node-base AS runtime
ENV NODE_ENV=production
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
COPY db ./db
USER node
EXPOSE 3000
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed && exec node dist/server.js"]
