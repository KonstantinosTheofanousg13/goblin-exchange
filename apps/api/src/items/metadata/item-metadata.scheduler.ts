/**
 * On startup: registers the 15-minute item metadata schedule in Redis and queues one run now.
 * Ingestion also calls requestRun() right after it stores new items.
 */
import { InjectQueue } from '@nestjs/bullmq';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Queue } from 'bullmq';
import { JOB_OPTIONS } from '../../common/job-options';
import {
  FILL_ITEM_METADATA_JOB,
  ITEM_METADATA_BOOT_JOB_ID,
  ITEM_METADATA_POLL_INTERVAL_MS,
  ITEM_METADATA_SCHEDULER_ID,
  ITEMS_QUEUE,
} from './item-metadata.constants';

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

  async requestRun(jobId: string): Promise<void> {
    await this.queue.add(
      FILL_ITEM_METADATA_JOB,
      {},
      { ...JOB_OPTIONS, jobId, removeOnComplete: true, removeOnFail: true },
    );
  }
}
