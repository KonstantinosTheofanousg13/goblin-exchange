import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { type Job, UnrecoverableError } from 'bullmq';
import { ITEM_METADATA_AFTER_INGESTION_JOB_ID } from '../items/metadata/item-metadata.constants';
import { ItemMetadataScheduler } from '../items/metadata/item-metadata.scheduler';
import { INGEST_COMMODITIES_JOB, INGESTION_QUEUE } from './ingestion.constants';
import { type IngestionResult, IngestionService } from './ingestion.service';

/**
 * BullMQ worker for the ingestion queue (like a JMS listener / Camel consumer).
 * Concurrency 1: one run at a time per instance. Across instances, the snapshot
 * unique constraint keeps runs idempotent anyway.
 */
@Processor(INGESTION_QUEUE, { concurrency: 1 })
export class IngestionProcessor extends WorkerHost {
  private readonly logger = new Logger(IngestionProcessor.name);

  constructor(
    private readonly ingestion: IngestionService,
    private readonly itemMetadata: ItemMetadataScheduler,
  ) {
    super();
  }

  async process(job: Job): Promise<IngestionResult> {
    switch (job.name) {
      case INGEST_COMMODITIES_JOB: {
        const result = await this.ingestion.ingestCommodities();
        if (result.status === 'ingested' && result.newItems > 0) {
          await this.requestItemMetadata(result.newItems);
        }
        return result;
      }
      default:
        // Retrying won't help: don't burn attempts on it.
        throw new UnrecoverableError(`Unknown job: ${job.name}`);
    }
  }

  /**
   * New items have no name yet: ask for a metadata run now instead of waiting up to
   * 15 minutes for the next scheduled one (on a fresh database, that's every item).
   * Only a nudge: the metadata job reads the item table itself, so if this fails,
   * the next scheduled run still picks the items up. The snapshot is already
   * stored, so a failure here must not fail (and retry) the ingestion job.
   */
  private async requestItemMetadata(newItems: number): Promise<void> {
    try {
      await this.itemMetadata.requestRun(ITEM_METADATA_AFTER_INGESTION_JOB_ID);
      this.logger.log(`${newItems} new items: item metadata lookup queued now`);
    } catch (error) {
      this.logger.warn(
        `Could not queue an item metadata run (${(error as Error).message}); the next scheduled run will pick up the ${newItems} new items`,
      );
    }
  }
}
