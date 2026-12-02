/**
 * Names and timing for the ingestion job. Blizzard publishes about hourly, so we poll
 * every 15 minutes; If-Modified-Since makes the polls in between almost free (304).
 */
export const INGESTION_QUEUE = 'ingestion';
export const INGEST_COMMODITIES_JOB = 'ingest-commodities';
export const COMMODITIES_SCHEDULER_ID = 'commodities-poll';
export const COMMODITIES_BOOT_JOB_ID = 'commodities-boot';

export const COMMODITIES_POLL_INTERVAL_MS = 15 * 60_000;
