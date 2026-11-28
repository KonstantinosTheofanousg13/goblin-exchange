import { testDatabaseUrl } from './test-database';

/**
 * Jest setupFiles for e2e tests: runs before each test file, before .env is loaded
 * (ConfigModule never overrides variables that are already set).
 */

// The separate test database (created and migrated by global-setup.ts).
process.env.DATABASE_URL = testDatabaseUrl();

// E2E tests share the dev Redis, and some boot the full AppModule. With ingestion
// on, they would change the dev job schedules and run real Blizzard lookups. Off,
// they need no Blizzard credentials either (as in CI). The ingestion and item
// metadata e2e tests drive their services directly, so they are unaffected.
process.env.INGESTION_ENABLED = 'false';
