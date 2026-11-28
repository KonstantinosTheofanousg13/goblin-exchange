# syntax=docker/dockerfile:1
# Build from the repo root:  docker build -f apps/api/Dockerfile .
# The root holds the npm workspaces lockfile, which `npm ci` checks against every
# workspace's package.json, so the context must be the root, not apps/api.

# Same Node major as .nvmrc; exact version pinned so builds are reproducible.
ARG NODE_IMAGE=node:24.18.0-bookworm-slim

# ---- build: all dependencies, Prisma client, compiled JS -------------------------
FROM ${NODE_IMAGE} AS build
# `prisma migrate` (tools stage) runs Prisma's schema engine, a native binary that
# links against OpenSSL, which the slim image lacks. Installed before `prisma generate`,
# which downloads the engine build matching the OpenSSL it finds. The runtime stage
# doesn't need it: the app's Prisma client has no native engine.
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Manifests first, sources later: the slow `npm ci` layer is rebuilt only when
# dependencies change, not on every code change (like a Maven dependency:go-offline layer).
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# Only the api workspace's dependencies. --ignore-scripts: the postinstall
# `prisma generate` needs the schema, which isn't copied yet; it runs explicitly below.
RUN npm ci --workspace @goblin-exchange/api --ignore-scripts

COPY apps/api apps/api
WORKDIR /app/apps/api
# prisma.config.ts requires DATABASE_URL, but generating the client never connects,
# so a placeholder is enough. Real URLs only exist at runtime, never in an image.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npx prisma generate \
 && npm run build

# ---- tools: for the one-off migrate and seed services ---------------------------
# The build stage as is: it has the Prisma CLI, the migrations and ts-node (seed.ts).
# Keeping these out of the runtime image keeps that image small and free of build tools.
FROM build AS tools
# No "new npm version available" notices in the job logs.
ENV NPM_CONFIG_UPDATE_NOTIFIER=false
USER node

# ---- runtime: production dependencies + compiled JS, non-root -------------------
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @goblin-exchange/api --omit=dev --omit=optional --ignore-scripts \
 && npm cache clean --force
# dist includes the compiled Prisma client (src/generated → dist/generated).
COPY --from=build /app/apps/api/dist apps/api/dist
WORKDIR /app/apps/api
# The node image's built-in unprivileged user (uid 1000): a compromised process
# can't modify the app or the system.
USER node
EXPOSE 3000
# `node` directly, not `npm start`: npm doesn't forward SIGTERM to the app, so
# shutdown hooks wouldn't run. Compose adds a tiny init (init: true) as PID 1.
CMD ["node", "dist/main.js"]
