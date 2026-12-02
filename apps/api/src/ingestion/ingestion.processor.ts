import {Processor, WorkerHost} from '@nestjs/bullmq';
import {Logger} from '@nestjs/common';
import {type Job, UnrecoverableError} from 'bullmq';
import {ITEM_METADATA_AFTER_INGESTION_JOB_ID} from '../items/metadata/item-metadata.constants';
import {ItemMetadataScheduler} from '../items/metadata/item-metadata.scheduler';
import {INGEST_COMMODITIES_JOB, INGESTION_QUEUE} from './ingestion.constants';
import {type IngestionResult, IngestionService} from './ingestion.service';

/**
 * BullMQ worker for the ingestion queue: runs each ingestion job,
 * one at a time, then asks for item metadata if new items appeared.
 */
@Processor(INGESTION_QUEUE, {concurrency: 1})
export class IngestionProcessor extends WorkerHost {
    private readonly logger = new Logger(IngestionProcessor.name);

    constructor(
        private readonly ingestion: IngestionService,
        private readonly itemMetadata: ItemMetadataScheduler,
    ) {
        super();
    }

    async process(job: Job): Promise<IngestionResult> {
        if (job.name !== INGEST_COMMODITIES_JOB) {
            throw new UnrecoverableError(`Unknown job: ${job.name}`);
        }
        const result = await this.ingestion.ingestCommodities();
        if (result.status === 'ingested' && result.newItems > 0) {
            await this.requestItemMetadata(result.newItems);
        }
        return result;
    }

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
