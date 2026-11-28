import { Injectable, Logger } from '@nestjs/common';
import { BlizzardClient } from '../../blizzard/blizzard.client';
import { BlizzardApiError } from '../../blizzard/blizzard.errors';
import { PrismaService } from '../../prisma/prisma.service';

/** Items read from the database per query. Small, so a run's progress is visible in the table. */
export const METADATA_BATCH_SIZE = 200;
/**
 * Items looked up in parallel. Each item is 2 sequential calls (item, then icon) of
 * ~100ms, so 4 in flight is about the shared 10 requests/second limit. More would
 * only queue up in the rate limiter, where commodities ingestion waits too.
 */
export const METADATA_CONCURRENCY = 4;
/** How long to wait before asking Blizzard again about an item it couldn't describe. */
export const METADATA_RECHECK_AFTER_MS = 7 * 24 * 60 * 60_000;

export interface ItemMetadataResult {
  /** Items looked up in this run. */
  checked: number;
  /** Items that now have a name, quality, class and (usually) an icon. */
  filled: number;
  /** Blizzard answered 404: unknown item id. Rechecked after a week. */
  notFound: number;
  /** Blizzard answered, but not usefully (e.g. unexpected shape). Rechecked after a week. */
  failed: number;
  durationMs: number;
}

type Outcome = 'filled' | 'notFound' | 'failed';

/**
 * Fills in name, quality, icon and class/subclass for items that ingestion created
 * as bare ids. One run works through every item that is due, then stops; the
 * scheduler starts the next run, which picks up items new since then.
 *
 * An item is due when it has no name and was never looked up, or was last looked up
 * more than a week ago (Blizzard didn't know it then; new patches add items).
 */
@Injectable()
export class ItemMetadataService {
  private readonly logger = new Logger(ItemMetadataService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly blizzard: BlizzardClient,
  ) {}

  async fillMissingMetadata(): Promise<ItemMetadataResult> {
    const startedAt = performance.now();
    const result = { checked: 0, filled: 0, notFound: 0, failed: 0 };
    const recheckBefore = new Date(Date.now() - METADATA_RECHECK_AFTER_MS);

    // Keyset pagination on the primary key: each query starts after the last id seen,
    // so a run always ends, even if an item somehow stays "due" after its lookup.
    let afterId = 0;
    for (;;) {
      const batch = await this.prisma.item.findMany({
        where: {
          id: { gt: afterId },
          name: null,
          OR: [
            { metadataCheckedAt: null },
            { metadataCheckedAt: { lt: recheckBefore } },
          ],
        },
        orderBy: { id: 'asc' },
        take: METADATA_BATCH_SIZE,
        select: { id: true },
      });
      if (batch.length === 0) break;
      afterId = batch[batch.length - 1].id;

      const ids = batch.map((item) => item.id);
      await forEachConcurrently(ids, METADATA_CONCURRENCY, async (id) => {
        result[await this.fillItem(id)]++;
        result.checked++;
      });
      this.logger.log(
        `Item metadata: ${result.checked} checked so far (${result.filled} filled, ` +
          `${result.notFound} not found, ${result.failed} failed)`,
      );
    }

    const durationMs = Math.round(performance.now() - startedAt);
    if (result.checked > 0) {
      this.logger.log(
        `Item metadata run done in ${(durationMs / 1000).toFixed(1)}s: ${result.checked} checked, ` +
          `${result.filled} filled, ${result.notFound} not found, ${result.failed} failed`,
      );
    }
    return { ...result, durationMs };
  }

  /**
   * Looks up one item and writes the answer straight away, so an interrupted run
   * keeps everything it fetched. Errors that may pass (Blizzard down, rate limit
   * wait exceeded, network) are rethrown and end the run: no point hammering an
   * API that's failing, and the job's retry tries again later.
   */
  private async fillItem(id: number): Promise<Outcome> {
    const metadataCheckedAt = new Date();
    try {
      const details = await this.blizzard.fetchItem(id);
      if (!details) {
        await this.prisma.item.update({
          where: { id },
          data: { metadataCheckedAt },
        });
        return 'notFound';
      }
      const icon = await this.blizzard.fetchItemIcon(details.mediaId);
      await this.prisma.item.update({
        where: { id },
        data: {
          name: details.name,
          quality: details.quality,
          classId: details.classId,
          subclassId: details.subclassId,
          icon,
          metadataCheckedAt,
        },
      });
      return 'filled';
    } catch (error) {
      if (!isItemSpecificError(error)) throw error;
      // Retrying now would get the same answer: remember the attempt, like a 404.
      this.logger.warn(
        `Item ${id}: ${(error as Error).message}; retrying in a week`,
      );
      await this.prisma.item.update({
        where: { id },
        data: { metadataCheckedAt },
      });
      return 'failed';
    }
  }
}

/**
 * Errors about this one item, not about Blizzard as a whole: a response with an
 * unexpected shape (no status), or a 4xx other than timeout/rate limit. Everything
 * else (5xx, 408, 429, network, timeouts, a rate limiter rejection) is not the
 * item's fault.
 */
function isItemSpecificError(error: unknown): boolean {
  if (!(error instanceof BlizzardApiError)) return false;
  const { status } = error;
  return (
    status === undefined ||
    (status >= 400 && status < 500 && status !== 408 && status !== 429)
  );
}

/**
 * Runs `task` for every value with at most `concurrency` in flight (a fixed-size
 * worker pool, like an ExecutorService with N threads draining one queue).
 * On the first error, workers stop taking new values; tasks already running finish,
 * then the error is rethrown.
 */
async function forEachConcurrently<T>(
  values: readonly T[],
  concurrency: number,
  task: (value: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  let failure: { error: unknown } | undefined;
  const worker = async () => {
    while (!failure && next < values.length) {
      const value = values[next++];
      try {
        await task(value);
      } catch (error) {
        failure ??= { error };
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, worker),
  );
  if (failure) throw failure.error;
}
