# Goblin Exchange

World of Warcraft Auction House market tracker for the EU region.
Ingests hourly commodity snapshots from the Blizzard API, builds price history and OHLC candles, and surfaces top movers.

- `apps/api` — NestJS backend (ingestion, market data, REST API)
- `apps/web` — React + Vite frontend (charts)

See [docs/DESIGN.md](docs/DESIGN.md) for the design.

## Getting started

The app runs locally only. There are two ways to run it:

- **Option 1: everything in Docker.** One command; no Node, no `.env`. Best for trying it out.
- **Option 2: local development.** Postgres and Redis in Docker; the API and website on your machine with Node, reloading on every change.

Both start with made-up **seed data** (30 items with 21 days of hourly prices) unless you add your own **Blizzard API keys** for real market data.

### Get Blizzard API keys (optional, for real data)

1. Create a client at <https://develop.battle.net/access/clients> (any name; no redirect URL needed).
2. In the repo directory, `cp .env.example .env`, then in `.env` set `BLIZZARD_CLIENT_ID`, `BLIZZARD_CLIENT_SECRET` and `INGESTION_ENABLED=true`.

With real data, the API fetches the current snapshot within seconds and then checks for a new one every 15 minutes (Blizzard publishes about hourly). Item names and icons are filled in by a background job that also runs every 15 minutes. On the very first start, its first run comes before the first snapshot is stored, so names start appearing about 15 minutes after you start the API. Filling them all then takes about 40 minutes for roughly 12,000 items, because Blizzard's rate limit allows 10 requests per second. Until an item has a name, it doesn't show up in search or categories. Data is only collected while the API runs, so gaps in the price history are expected.

Seed data and real data shouldn't be mixed. To switch from one to the other, start from an empty database: `docker compose down -v` (this deletes all data, including the Docker volumes).

### Option 1: everything in Docker

Prerequisites: **Docker** with Docker Compose v2 (`docker compose`), for example Docker Desktop, running. And **Git**.

```bash
git clone https://github.com/KonstantinosTheofanousg13/goblin-exchange.git
cd goblin-exchange
docker compose up
```

Open <http://localhost:8080> (API docs: <http://localhost:8080/docs>).

The first run builds the images, which takes a few minutes. Compose then starts everything in order: Postgres and Redis, a one-off job that creates the tables, a one-off job that loads seed data (only into an empty database, and only without Blizzard keys), the API, and the website.

- Stop with Ctrl+C, or run in the background with `docker compose up -d` and stop with `docker compose down`. Data is kept in Docker volumes.
- After pulling new code, run `docker compose up --build` to rebuild the images.
- Port 8080 taken? Run `WEB_PORT=8081 docker compose up` (or set `WEB_PORT` in `.env`). Postgres and Redis are also published on 5432 and 6379 for local development; if those are taken, set `POSTGRES_PORT` / `REDIS_PORT`.

### Option 2: local development

Prerequisites:

- **Node.js 24** (the version in [`.nvmrc`](.nvmrc)), with the npm that comes with it. With [nvm](https://github.com/nvm-sh/nvm): `nvm install` in the repo directory.
- **Docker** with Docker Compose v2, running, and **Git**.

Ports used: 5432 (Postgres), 6379 (Redis), 3000 (API) and 5173 (website). If Postgres or Redis already use their port on your machine, change `POSTGRES_PORT` / `REDIS_PORT` in `.env` and the port in `DATABASE_URL` / `REDIS_URL` to match.

#### 1. Clone and install

```bash
git clone https://github.com/KonstantinosTheofanousg13/goblin-exchange.git
cd goblin-exchange
nvm install            # or install Node 24 another way
cp .env.example .env   # before npm install: the install step reads DATABASE_URL from it
npm install            # from the repo root only (npm workspaces)
```

`npm install` also generates the Prisma client (the database access code). Newer npm versions may warn that they skipped install scripts of some dependencies (`npm warn allow-scripts`); you can ignore that, the app doesn't need them.

#### 2. Choose your data

- **Real data:** set your Blizzard keys in `.env` and leave `INGESTION_ENABLED=true` (see above).
- **Seed data:** set `INGESTION_ENABLED=false` in `.env` and leave the Blizzard keys empty.

#### 3. Start the database and apply the schema

```bash
docker compose up -d --wait postgres redis   # only the infrastructure, not the app containers
npm run db:deploy -w @goblin-exchange/api    # create the tables
```

Seed data only: load it with

```bash
npm run db:seed -w @goblin-exchange/api
```

#### 4. Run the API and the website

In two terminals, from the repo root:

```bash
npm run dev:api   # API on http://localhost:3000, docs at http://localhost:3000/docs
npm run dev:web   # website on http://localhost:5173
```

Open <http://localhost:5173>.

Stop the API and website with Ctrl+C, and the database with `docker compose stop`. Data is kept in Docker volumes. Next time, run `docker compose up -d --wait postgres redis` and step 4 again.
