# Goblin Exchange

World of Warcraft Auction House market tracker for the EU region.
Ingests hourly commodity snapshots from the Blizzard API, builds price history and OHLC candles, and surfaces top movers.

- `apps/api` — NestJS backend (ingestion, market data, REST API)
- `apps/web` — React + Vite frontend (charts)

See [docs/DESIGN.md](docs/DESIGN.md) for the design.

## Getting started

The app runs locally only: Postgres and Redis run in Docker, and the API and website run on your machine with Node.

### Prerequisites

- **Node.js 24** (the version in [`.nvmrc`](.nvmrc)), with the npm that comes with it. With [nvm](https://github.com/nvm-sh/nvm): `nvm install` in the repo directory.
- **Docker** with Docker Compose v2 (`docker compose`), for example Docker Desktop. It must be running.
- **Git**.
- Optional: a **Blizzard API client** for real market data (see option A below). Without one, you can use made-up seed data (option B).

Ports used: 5432 (Postgres), 6379 (Redis), 3000 (API) and 5173 (website). If Postgres or Redis already use their port on your machine, change `POSTGRES_PORT` / `REDIS_PORT` in `.env` and the port in `DATABASE_URL` / `REDIS_URL` to match.

### 1. Clone and install

```bash
git clone https://github.com/KonstantinosTheofanousg13/goblin-exchange.git
cd goblin-exchange
nvm install            # or install Node 24 another way
cp .env.example .env   # before npm install: the install step reads DATABASE_URL from it
npm install            # from the repo root only (npm workspaces)
```

`npm install` also generates the Prisma client (the database access code).

### 2. Choose your data

**Option A: real data, with your own Blizzard API keys**

1. Create a client at <https://develop.battle.net/access/clients> (any name; no redirect URL needed).
2. In `.env`, set `BLIZZARD_CLIENT_ID` and `BLIZZARD_CLIENT_SECRET`, and leave `INGESTION_ENABLED=true`.

**Option B: seed data, no Blizzard account**

In `.env`, set `INGESTION_ENABLED=false` and leave the Blizzard keys empty. You'll load fake data in step 3.

### 3. Start the database and apply the schema

```bash
docker compose up -d --wait                  # Postgres + Redis
npm run db:deploy -w @goblin-exchange/api    # create the tables
```

Option B only: load the seed data (30 made-up items with 21 days of hourly prices):

```bash
npm run db:seed -w @goblin-exchange/api
```

### 4. Run the API and the website

In two terminals, from the repo root:

```bash
npm run dev:api   # API on http://localhost:3000, docs at http://localhost:3000/docs
npm run dev:web   # website on http://localhost:5173
```

Open <http://localhost:5173>.

With option A, the API fetches the current snapshot right away and checks for a new one every 15 minutes (Blizzard publishes about hourly). Item names and icons are filled in by a background job. The first time, that takes about 40 minutes for roughly 12,000 items, because Blizzard's rate limit allows 10 requests per second. Until then, items without a name don't show up in search or categories. Data is only collected while the API runs, so gaps in the price history are expected.

### Stopping and starting again

Stop the API and website with Ctrl+C, and the database with `docker compose stop`. Data is kept in Docker volumes. Next time, run `docker compose up -d --wait` and step 4 again.

To switch from seed data to real data, empty the database first: `npx prisma migrate reset` in `apps/api` (this deletes all data), then follow option A.
