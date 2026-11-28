import { PrismaPg } from '@prisma/adapter-pg';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { PrismaClient } from '../../src/generated/prisma/client';
import { testDatabaseUrl } from './test-database';

/**
 * Jest globalSetup: runs once before all e2e test files. Creates the test database
 * if it doesn't exist yet, then applies migrations to it (a no-op when it's current).
 * Like a Flyway migrate before an integration test suite.
 */
export default async function globalSetup(): Promise<void> {
  const url = new URL(testDatabaseUrl());
  const name = url.pathname.slice(1);

  // CREATE DATABASE must run while connected to another database.
  const admin = new URL(url);
  admin.pathname = '/postgres';
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: admin.toString() }),
  });
  try {
    const existing = await prisma.$queryRaw<unknown[]>`
      SELECT 1 FROM pg_database WHERE datname = ${name}`;
    if (existing.length === 0) {
      // Identifiers can't be bind parameters; the name comes from our own config.
      await prisma.$executeRawUnsafe(`CREATE DATABASE "${name}"`);
    }
  } finally {
    await prisma.$disconnect();
  }

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: join(__dirname, '../..'),
    env: { ...process.env, DATABASE_URL: url.toString() },
    stdio: 'ignore',
  });
}
