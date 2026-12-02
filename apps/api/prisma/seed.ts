/**
 * Dev-only seed: fake EU commodity history, so the UI has something to show
 * before real Blizzard data exists. Run with `npm run db:seed`.
 *
 * - 30 made-up items with ids in a reserved range (990_000_001+), so they can't
 *   collide with real Blizzard item ids.
 * - One snapshot per hour for the last 21 days, prices following a random walk.
 * - Deterministic prices (seeded PRNG): every run produces the same price series;
 *   timestamps are relative to now, so --force twice in the same hour hits the
 *   snapshot unique constraint.
 *
 * Refuses to run if the database already has snapshots, unless --force.
 * With --if-empty (Docker Compose), seeds only an empty database and only when
 * INGESTION_ENABLED is false; otherwise it does nothing and exits successfully.
 * Before ingesting real data, wipe it: `npx prisma migrate reset` (in apps/api).
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { isIngestionEnabled } from '../src/config/env.schema';
import { PrismaClient } from '../src/generated/prisma/client';

config({ path: ['.env', '../../.env'], quiet: true });

const REGION = 'eu';
const DAYS = 21;
const FIRST_ITEM_ID = 990_000_001;
const COPPER_PER_GOLD = 10_000;

/** name, quality, starting price in gold, typical listed quantity */
const ITEMS: [string, string, number, number][] = [
  ['Emberleaf', 'COMMON', 12, 180_000],
  ['Duskthorn', 'COMMON', 8.5, 240_000],
  ['Moonpetal', 'COMMON', 21, 95_000],
  ['Gloomcap Spore', 'COMMON', 4.2, 410_000],
  ['Starsilver Ore', 'COMMON', 18, 150_000],
  ['Ironvein Ore', 'COMMON', 6.8, 320_000],
  ['Cinderite Ore', 'UNCOMMON', 44, 38_000],
  ['Gloomhide Leather', 'COMMON', 9.9, 200_000],
  ['Stormscale', 'UNCOMMON', 31, 52_000],
  ['Wyrmbone Fragment', 'RARE', 260, 4_100],
  ['Weavecloth Bolt', 'COMMON', 3.1, 520_000],
  ['Spellthread Spool', 'UNCOMMON', 57, 21_000],
  ['Arcane Dust', 'COMMON', 2.4, 900_000],
  ['Resonant Shard', 'UNCOMMON', 38, 64_000],
  ['Prismatic Crystal', 'RARE', 410, 2_600],
  ['Riverfin Snapper', 'COMMON', 5.6, 140_000],
  ['Deepwater Eel', 'COMMON', 11, 77_000],
  ['Glowfang Steak', 'COMMON', 7.3, 110_000],
  ['Sunroot Tuber', 'COMMON', 1.8, 610_000],
  ['Frostberry', 'COMMON', 2.9, 380_000],
  ['Alchemical Catalyst', 'UNCOMMON', 72, 15_000],
  ['Elixir Base', 'COMMON', 14, 160_000],
  ['Flux Powder', 'COMMON', 0.9, 1_200_000],
  ['Tempered Ingot', 'UNCOMMON', 95, 9_800],
  ['Voidstone', 'RARE', 1_350, 700],
  ['Ley Crystal', 'UNCOMMON', 120, 6_400],
  ['Runic Ink', 'COMMON', 16, 88_000],
  ['Gilded Parchment', 'COMMON', 6.1, 130_000],
  ['Titan Resin', 'UNCOMMON', 48, 27_000],
  ['Phoenix Ash', 'RARE', 2_900, 260],
];

/** Auction house category per item: [Blizzard item class id, subclass id], named below. */
const CATEGORY: Record<string, [number, number]> = {
  Emberleaf: [7, 9],
  Duskthorn: [7, 9],
  Moonpetal: [7, 9],
  'Gloomcap Spore': [7, 9],
  'Starsilver Ore': [7, 7],
  'Ironvein Ore': [7, 7],
  'Cinderite Ore': [7, 7],
  'Tempered Ingot': [7, 7],
  'Gloomhide Leather': [7, 6],
  Stormscale: [7, 6],
  'Wyrmbone Fragment': [7, 6],
  'Weavecloth Bolt': [7, 5],
  'Spellthread Spool': [7, 5],
  'Arcane Dust': [7, 12],
  'Resonant Shard': [7, 12],
  'Riverfin Snapper': [7, 8],
  'Deepwater Eel': [7, 8],
  'Glowfang Steak': [7, 8],
  'Sunroot Tuber': [7, 8],
  'Runic Ink': [7, 16],
  'Gilded Parchment': [7, 16],
  'Ley Crystal': [7, 10],
  'Phoenix Ash': [7, 10],
  'Flux Powder': [7, 1],
  'Alchemical Catalyst': [7, 11],
  'Titan Resin': [7, 18],
  Frostberry: [0, 5],
  'Elixir Base': [0, 2],
  'Prismatic Crystal': [3, 10],
  Voidstone: [3, 9],
};

const CLASS_NAMES: Record<number, string> = {
  0: 'Consumable',
  3: 'Gem',
  7: 'Tradeskill',
};

const SUBCLASS_NAMES: Record<string, string> = {
  '0/2': 'Elixir',
  '0/5': 'Food & Drink',
  '3/9': 'Other',
  '3/10': 'Multiple Stats',
  '7/1': 'Parts',
  '7/5': 'Cloth',
  '7/6': 'Leather',
  '7/7': 'Metal & Stone',
  '7/8': 'Cooking',
  '7/9': 'Herb',
  '7/10': 'Elemental',
  '7/11': 'Other',
  '7/12': 'Enchanting',
  '7/16': 'Inscription',
  '7/18': 'Optional Reagents',
};

/** Small deterministic PRNG (mulberry32), so seeds are reproducible. */
function prng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Roughly normal noise (sum of uniforms), mean 0, sd ~1. */
function gaussian(random: () => number): number {
  let sum = 0;
  for (let i = 0; i < 6; i++) sum += random();
  return (sum - 3) / Math.sqrt(0.5);
}

async function main() {
  const force = process.argv.includes('--force');
  const ifEmpty = process.argv.includes('--if-empty');
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });

  try {
    // --if-empty (used by the Docker Compose seed service, which runs on every
    // `docker compose up`): seed only a brand-new database, and only when this setup
    // won't ingest real data. Otherwise do nothing and exit 0, so services waiting
    // for the seed to finish still start.
    if (ifEmpty) {
      if (isIngestionEnabled(process.env)) {
        console.log(
          'INGESTION_ENABLED is true: real data will be ingested, so no seed data.',
        );
        return;
      }
      const [items, snapshots] = await Promise.all([
        prisma.item.count(),
        prisma.snapshot.count(),
      ]);
      if (items > 0 || snapshots > 0) {
        console.log(
          `Database already has data (${items} items, ${snapshots} snapshots): not seeding.`,
        );
        return;
      }
    }

    // Item metadata is always upserted, so re-running the seed after a schema change
    // (e.g. new category columns) updates existing items without wiping price history.
    for (const [i, [name, quality]] of ITEMS.entries()) {
      const [classId, subclassId] = CATEGORY[name];
      const data = {
        name,
        quality,
        classId,
        className: CLASS_NAMES[classId],
        subclassId,
        subclassName: SUBCLASS_NAMES[`${classId}/${subclassId}`],
      };
      await prisma.item.upsert({
        where: { id: FIRST_ITEM_ID + i },
        create: { id: FIRST_ITEM_ID + i, ...data },
        update: data,
      });
    }

    const existing = await prisma.snapshot.count();
    if (existing > 0 && !force) {
      console.error(
        `Item metadata updated. Database already has ${existing} snapshots, so no price history was added. Use --force to add seed data anyway, ` +
          'or wipe first with `npx prisma migrate reset` (in apps/api).',
      );
      process.exitCode = 1;
      return;
    }

    const random = prng(42);

    // Per item: current price (gold), hourly volatility, and a slow drift that flips now and then.
    const state = ITEMS.map(([, , startGold]) => ({
      price: startGold,
      volatility: 0.004 + random() * 0.012,
      drift: (random() - 0.5) * 0.002,
    }));

    const hours = DAYS * 24;
    const lastHour = new Date();
    lastHour.setUTCMinutes(5, 0, 0); // Blizzard-ish: a few minutes past the hour
    let created = 0;

    for (let h = hours - 1; h >= 0; h--) {
      const capturedAt = new Date(lastHour.getTime() - h * 3_600_000);
      // Skip a few hours, like real snapshots that drift or go missing.
      if (random() < 0.03) continue;

      const prices = ITEMS.map(([, , , baseQuantity], i) => {
        const s = state[i];
        if (random() < 0.01) s.drift = (random() - 0.5) * 0.004; // occasional trend change
        const shock = random() < 0.004 ? (random() - 0.4) * 0.5 : 0; // rare spike/crash
        s.price = Math.max(
          0.01,
          s.price * (1 + s.drift + s.volatility * gaussian(random) + shock),
        );

        const dailyCycle =
          1 +
          0.25 * Math.sin(((capturedAt.getUTCHours() - 6) / 24) * 2 * Math.PI);
        const totalQuantity = Math.max(
          1,
          Math.round(baseQuantity * dailyCycle * (0.85 + random() * 0.3)),
        );
        const marketPrice = BigInt(Math.round(s.price * COPPER_PER_GOLD));
        const minPrice =
          (marketPrice * BigInt(970 + Math.floor(random() * 25))) / 1000n;
        return {
          itemId: FIRST_ITEM_ID + i,
          capturedAt,
          minPrice,
          marketPrice,
          totalQuantity,
          listingCount: Math.max(
            1,
            Math.round(totalQuantity / (40 + random() * 160)),
          ),
        };
      });

      await prisma.snapshot.create({
        data: {
          region: REGION,
          lastModified: capturedAt,
          auctionCount: prices.reduce((sum, p) => sum + p.listingCount, 0),
          prices: { createMany: { data: prices } },
        },
      });
      created++;
    }

    console.log(
      `Seeded ${ITEMS.length} items and ${created} hourly snapshots (${DAYS} days, region ${REGION}).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
