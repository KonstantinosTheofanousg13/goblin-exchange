import { config } from 'dotenv';

/**
 * E2E tests use their own database next to the dev one (`goblin_exchange` →
 * `goblin_exchange_test`), so they can't touch dev data. That matters for jobs
 * that work through the whole item table, like the item metadata lookup.
 */
export function testDatabaseUrl(): string {
  // Same lookup as prisma.config.ts and ConfigModule: the env first, then .env.
  config({ path: ['.env', '../../.env'], quiet: true });
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error('DATABASE_URL is not set (see .env.example)');
  const url = new URL(base);
  const name = url.pathname.slice(1);
  if (!name.endsWith('_test')) url.pathname = `/${name}_test`;
  return url.toString();
}
