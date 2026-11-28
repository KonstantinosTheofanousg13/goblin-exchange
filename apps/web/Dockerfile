# syntax=docker/dockerfile:1
# Build from the repo root:  docker build -f apps/web/Dockerfile .
# (The npm workspaces lockfile lives at the root.)

# ---- build: Vite production bundle -----------------------------------------------
FROM node:24.18.0-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @goblin-exchange/web --ignore-scripts
COPY apps/web apps/web
RUN npm run build --workspace @goblin-exchange/web

# ---- runtime: static files served by nginx ---------------------------------------
# No Node at runtime: the site is plain HTML/JS/CSS. nginx serves it and forwards
# /api (and the API docs) to the api service, so the browser sees one origin (no CORS),
# the same way the Vite dev server's proxy does in local development.
FROM nginx:1.30.8-alpine3.24
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
