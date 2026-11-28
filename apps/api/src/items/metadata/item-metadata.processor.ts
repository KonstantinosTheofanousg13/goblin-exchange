import { Processor, WorkerHost } from '@nestjs/bullmq';
import { type Job, UnrecoverableError } from 'bullmq';
import { FILL_ITEM_METADATA_JOB, ITEMS_QUEUE } from './item-metadata.constants';
import {
  type ItemMetadataResult,
  ItemMetadataService,
} from './item-metadata.service';

/**
 * BullMQ worker for the items queue. Concurrency 1: two runs at once would look up
 * the same items twice (harmless, but it wastes the shared Blizzard rate limit).
 * While a long backfill runs, the scheduler's next job waits in the queue.
 */
@Processor(ITEMS_QUEUE, { concurrency: 1 })
export class ItemMetadataProcessor extends WorkerHost {
  constructor(private readonly metadata: ItemMetadataService) {
    super();
  }

  async process(job: Job): Promise<ItemMetadataResult> {
    switch (job.name) {
      case FILL_ITEM_METADATA_JOB:
        return this.metadata.fillMissingMetadata();
      default:
        throw new UnrecoverableError(`Unknown job: ${job.name}`);
    }
  }
}
