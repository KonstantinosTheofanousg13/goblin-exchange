import { Processor, WorkerHost } from '@nestjs/bullmq';
import { type Job, UnrecoverableError } from 'bullmq';
import { FILL_ITEM_METADATA_JOB, ITEMS_QUEUE } from './item-metadata.constants';
import {
  type ItemMetadataResult,
  ItemMetadataService,
} from './item-metadata.service';

/** BullMQ worker for the items queue: fills in names and icons, one run at a time. */
@Processor(ITEMS_QUEUE, { concurrency: 1 })
export class ItemMetadataProcessor extends WorkerHost {
  constructor(private readonly metadata: ItemMetadataService) {
    super();
  }

  async process(job: Job): Promise<ItemMetadataResult> {
    if (job.name !== FILL_ITEM_METADATA_JOB) {
      throw new UnrecoverableError(`Unknown job: ${job.name}`);
    }
    return this.metadata.fillMissingMetadata();
  }
}
