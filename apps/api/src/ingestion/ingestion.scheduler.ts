/**
 * On startup: registers the 15-minute ingestion schedule in Redis (once, even with many
 * instances) and queues one run right away, so a restart doesn't delay ingestion.
 */
import { InjectQueue } from '@nestjs/bullmq';
import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import type { Queue } from 'bullmq';
import { JOB_OPTIONS } from '../common/job-options';
import {
  COMMODITIES_BOOT_JOB_ID,
  COMMODITIES_POLL_INTERVAL_MS,
  COMMODITIES_SCHEDULER_ID,
  INGEST_COMMODITIES_JOB,
  INGESTION_QUEUE,
} from './ingestion.constants';

@Injectable()
export class IngestionScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(IngestionScheduler.name);

  constructor(@InjectQueue(INGESTION_QUEUE) private readonly queue: Queue) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.upsertJobScheduler(
      COMMODITIES_SCHEDULER_ID,
      { every: COMMODITIES_POLL_INTERVAL_MS },
      { name: INGEST_COMMODITIES_JOB, opts: JOB_OPTIONS },
    );

    await this.queue.add(
      INGEST_COMMODITIES_JOB,
      {},
      {
        ...JOB_OPTIONS,
        jobId: COMMODITIES_BOOT_JOB_ID,
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
    this.logger.log(
      `Commodities ingestion scheduled every ${COMMODITIES_POLL_INTERVAL_MS / 60_000} minutes, first run queued now`,
    );
  }
}
