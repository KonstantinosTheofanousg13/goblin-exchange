import { InjectQueue } from '@nestjs/bullmq';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { JobsOptions, Queue } from 'bullmq';
import {
  FILL_ITEM_METADATA_JOB,
  ITEM_METADATA_BOOT_JOB_ID,
  ITEM_METADATA_POLL_INTERVAL_MS,
  ITEM_METADATA_SCHEDULER_ID,
  ITEMS_QUEUE,
} from './item-metadata.constants';

const JOB_OPTIONS: JobsOptions = {
  // A run that fails (Blizzard or the DB down) is retried at minute scale; the
  // items it already stored are kept, so a retry continues where it stopped.
  attempts: 3,
  backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: 100,
  removeOnFail: 500,
};

/**
 * Registers the recurring metadata job on startup and queues one run now, the same
 * way IngestionScheduler does (see there for why the boot run is needed). Also lets
 * ingestion ask for a run right after it stored new items (`requestRun`).
 */
@Injectable()
export class ItemMetadataScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(ItemMetadataScheduler.name);

  constructor(@InjectQueue(ITEMS_QUEUE) private readonly queue: Queue) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      ITEM_METADATA_SCHEDULER_ID,
      { every: ITEM_METADATA_POLL_INTERVAL_MS },
      { name: FILL_ITEM_METADATA_JOB, opts: JOB_OPTIONS },
    );
    await this.requestRun(ITEM_METADATA_BOOT_JOB_ID);
    this.logger.log(
      `Item metadata lookup scheduled every ${ITEM_METADATA_POLL_INTERVAL_MS / 60_000} minutes, first run queued now`,
    );
  }

  /**
   * Queues a one-off run now, besides the 15-minute schedule. The fixed `jobId`
   * deduplicates: while a job with that id is waiting or running, adding it again is
   * a no-op. Removing it when done lets the next request add it again.
   */
  async requestRun(jobId: string): Promise<void> {
    await this.queue.add(
      FILL_ITEM_METADATA_JOB,
      {},
      { ...JOB_OPTIONS, jobId, removeOnComplete: true, removeOnFail: true },
    );
  }
}
