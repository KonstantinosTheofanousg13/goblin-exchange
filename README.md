# Goblin Exchange

A market tracker for the World of Warcraft Auction House (EU region, commodities only).

Every hour Blizzard publishes a snapshot of all commodity listings in the EU (herbs, ore, cloth and so on). Goblin Exchange collects those snapshots and turns them into market data:

- **Price history** and **candlestick (OHLC) charts** for every item
- **Top movers**: the items whose price rose or fell the most
- **Browse and search** items by name and category, with icons and quality colours

Under the hood it's a small market-data pipeline: snapshot ingestion → time series → candles. Full design: [docs/DESIGN.md](docs/DESIGN.md).

## Tech stack

| Part | Tech |
|---|---|
| Backend (`apps/api`) | Node.js 24, TypeScript, NestJS, Jest |
| Database | PostgreSQL, Prisma |
| Background jobs | Redis, BullMQ |
| Frontend (`apps/web`) | React, Vite, TanStack Query, Lightweight Charts |
| Running it | Docker Compose, npm workspaces (monorepo) |

## Run it on your machine

You need **Git** and **Docker** (with Docker Compose v2, for example Docker Desktop) running.

```bash
git clone https://github.com/KonstantinosTheofanousg13/goblin-exchange.git
cd goblin-exchange
docker compose up
```

Open <http://localhost:8080>. API docs (Swagger) are at <http://localhost:8080/docs>.

The first run builds the images and takes a few minutes. With no extra setup, the app starts with **sample data**: 30 made-up items with 21 days of hourly prices.

- Stop: Ctrl+C (or `docker compose up -d` to run in the background, and `docker compose down` to stop).
- After pulling new code: `docker compose up --build`.
- Port 8080 taken? `WEB_PORT=8081 docker compose up`.

## Use real market data (optional)

1. Create a free API client at <https://develop.battle.net/access/clients> (any name, no redirect URL needed).
2. Create your `.env` and fill in the keys:
   ```bash
   cp .env.example .env
   # in .env: set BLIZZARD_CLIENT_ID, BLIZZARD_CLIENT_SECRET and INGESTION_ENABLED=true
   ```
3. Start from an empty database, so sample and real data don't mix:
   ```bash
   docker compose down -v   # deletes all data
   docker compose up
   ```

Prices appear within seconds. Item names and icons are fetched in the background: the first ones show up within a minute, all ~12,000 items take about 40 minutes (Blizzard allows 10 requests per second). Data is only collected while the app runs, so gaps in the history are normal.

## Local development

For working on the code, run Postgres and Redis in Docker and the API and website with Node, so they reload on every change.

**You also need:** Node.js 24 (see [`.nvmrc`](.nvmrc); with nvm, run `nvm install`). Ports 5432, 6379, 3000 and 5173 must be free (or change them in `.env`).

```bash
cp .env.example .env     # first: npm install reads DATABASE_URL from it
npm install              # from the repo root only (npm workspaces)

npm run dev:infra                           # start Postgres + Redis
npm run db:deploy -w @goblin-exchange/api   # create the tables
```

Choose your data in `.env`:

- **Real data:** Blizzard keys set and `INGESTION_ENABLED=true`.
- **Sample data:** `INGESTION_ENABLED=false`, then load it with `npm run db:seed -w @goblin-exchange/api`.

Then, in two terminals:

```bash
npm run dev:api   # API on http://localhost:3000 (docs at /docs)
npm run dev:web   # website on http://localhost:5173
```

Open <http://localhost:5173>. Run the tests with `npm test`. Stop the database with `docker compose stop`.

Both ways of running share the same Docker volumes, so your data stays when you switch. Don't run both with real data at the same time: they'd share your Blizzard rate limit.
