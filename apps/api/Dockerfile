# syntax=docker/dockerfile:1
# Builds the NestJS API image. Run from the repo root: docker build -f apps/api/Dockerfile .
# Stages: build (compile), tools (migrations and seed jobs), runtime (the slim image that runs the API).

ARG NODE_IMAGE=node:24.18.0-bookworm-slim

FROM ${NODE_IMAGE} AS build
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @goblin-exchange/api --ignore-scripts

COPY apps/api apps/api
WORKDIR /app/apps/api
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate \
 && npm run build

FROM build AS tools
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
USER node

FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @goblin-exchange/api --omit=dev --omit=optional --ignore-scripts \
 && npm cache clean --force
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
