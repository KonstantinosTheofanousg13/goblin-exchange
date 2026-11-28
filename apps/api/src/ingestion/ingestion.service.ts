import { Inject, Injectable, Logger } from '@nestjs/common';
import { BlizzardClient } from '../blizzard/blizzard.client';
import { blizzardConfig, type BlizzardConfig } from '../config/blizzard.config';
import { PrismaService } from '../prisma/prisma.service';
import type { ItemAggregate } from './commodity-aggregator';
import { aggregateCommodityStream } from './commodity-stream';

/** Max rows per INSERT: 7 columns × 5,000 rows stays under Postgres's 65,535 bind parameters. */
const PRICE_BATCH_SIZE = 5_000;
/** Interactive transaction budget (Prisma's default is 5s). */
const TRANSACTION_TIMEOUT_MS = 60_000;

export type IngestionResult =
  /** Blizzard answered 304: no new snapshot since the last one. */
  | { status: 'not-modified' }
  /** Blizzard sent a snapshot we already have (it ignored If-Modified-Since). */
  | { status: 'unchanged'; lastModified: Date }
  /** Another run stored this snapshot first (unique constraint). */
  | { status: 'duplicate'; lastModified: Date }
  | {
      status: 'ingested';
      snapshotId: number;
      lastModified: Date;
      items: number;
      /** Item ids seen for the first time (stored without metadata yet). */
      newItems: number;
      auctions: number;
      invalid: number;
      /** JSON payload size in bytes. */
      payloadBytes: number;
      /** Wall time of the whole run: fetch + parse + store. */
      durationMs: number;
    };

/**
 * One ingestion run: fetch → stream-aggregate → store, idempotent per snapshot.
 * Safe to run any number of times, concurrently or not.
 */
@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly blizzard: BlizzardClient,
    @Inject(blizzardConfig.KEY) private readonly config: BlizzardConfig,
  ) {}

  async ingestCommodities(): Promise<IngestionResult> {
    const startedAt = performance.now();
    const region = this.config.region;
    const latest = await this.prisma.snapshot.findFirst({
      where: { region },
      orderBy: { lastModified: 'desc' },
      select: { lastModified: true },
    });

    const response = await this.blizzard.fetchCommodities(latest?.lastModified);
    if (response.status === 'not-modified') {
      this.logger.debug('No new commodities snapshot (304)');
      return { status: 'not-modified' };
    }

    const { lastModified, body } = response;
    if (latest && lastModified <= latest.lastModified) {
      body.destroy(); // don't download a snapshot we already have
      this.logger.debug(`Snapshot ${lastModified.toISOString()} already stored`);
      return { status: 'unchanged', lastModified };
    }

    this.logger.log(`Downloading snapshot ${lastModified.toISOString()}`);
    const downloadStartedAt = performance.now();
    const aggregate = await aggregateCommodityStream(body);
    const storeStartedAt = performance.now();
    if (aggregate.invalidCount > 0) {
      this.logger.warn(`Skipped ${aggregate.invalidCount} listings with an unexpected shape`);
    }

    let stored: { snapshotId: number; newItems: number };
    try {
      stored = await this.store(region, lastModified, aggregate.auctionCount, aggregate.items);
    } catch (error) {
      if (isUniqueViolation(error)) {
        this.logger.log(`Snapshot ${lastModified.toISOString()} was stored by another run`);
        return { status: 'duplicate', lastModified };
      }
      throw error;
    }

    const finishedAt = performance.now();
    const durationMs = Math.round(finishedAt - startedAt);
    this.logger.log(
      `Ingested snapshot ${lastModified.toISOString()}: ${aggregate.items.length} items ` +
        `(${stored.newItems} new), ` +
        `${aggregate.auctionCount} auctions, ${formatMegabytes(aggregate.payloadBytes)} ` +
        `in ${formatSeconds(durationMs)} ` +
        `(request ${formatSeconds(downloadStartedAt - startedAt)}, ` +
        `download+parse ${formatSeconds(storeStartedAt - downloadStartedAt)}, ` +
        `store ${formatSeconds(finishedAt - storeStartedAt)})`,
    );
    return {
      status: 'ingested',
      snapshotId: stored.snapshotId,
      lastModified,
      items: aggregate.items.length,
      newItems: stored.newItems,
      auctions: aggregate.auctionCount,
      invalid: aggregate.invalidCount,
      payloadBytes: aggregate.payloadBytes,
      durationMs,
    };
  }

  /** All-or-nothing: a snapshot row only exists if all its prices were stored. */
  private store(
    region: string,
    lastModified: Date,
    auctionCount: number,
    items: ItemAggregate[],
  ): Promise<{ snapshotId: number; newItems: number }> {
    return this.prisma.$transaction(
      async (tx) => {
        // First, so a duplicate snapshot fails fast on the unique constraint.
        const snapshot = await tx.snapshot.create({
          data: { region, lastModified, auctionCount },
        });
        // New item ids get a bare row; the item metadata job fills in names later.
        // With skipDuplicates (ON CONFLICT DO NOTHING), `count` is the number of new ids.
        const { count: newItems } = await tx.item.createMany({
          data: items.map((item) => ({ id: item.itemId })),
          skipDuplicates: true,
        });
        for (let i = 0; i < items.length; i += PRICE_BATCH_SIZE) {
          await tx.itemPriceHourly.createMany({
            data: items.slice(i, i + PRICE_BATCH_SIZE).map((item) => ({
              snapshotId: snapshot.id,
              itemId: item.itemId,
              capturedAt: lastModified,
              minPrice: item.minPrice,
              marketPrice: item.marketPrice,
              totalQuantity: item.totalQuantity,
              listingCount: item.listingCount,
            })),
          });
        }
        return { snapshotId: snapshot.id, newItems };
      },
      { timeout: TRANSACTION_TIMEOUT_MS },
    );
  }
}

/** Prisma's unique-constraint error. Matched by code, not instanceof (see blizzard.resilience.ts). */
function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'P2002';
}

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function formatMegabytes(bytes: number): string {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
