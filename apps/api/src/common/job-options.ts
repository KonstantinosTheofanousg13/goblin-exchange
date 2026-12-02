/**
 * Shared BullMQ job settings: 3 attempts with backoff from 1 minute (for outages that last
 * minutes), keeping the last 100 completed and 500 failed jobs in Redis for debugging.
 */
import type { JobsOptions } from 'bullmq';

export const JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: 100,
  removeOnFail: 500,
};
