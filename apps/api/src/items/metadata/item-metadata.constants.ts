/** Its own queue, so a long metadata backfill never delays commodities ingestion. */
export const ITEMS_QUEUE = 'items';
export const FILL_ITEM_METADATA_JOB = 'fill-item-metadata';
export const ITEM_METADATA_SCHEDULER_ID = 'item-metadata-poll';
/** Fixed id of the one-off run queued at boot (deduplicates concurrent boots). */
export const ITEM_METADATA_BOOT_JOB_ID = 'item-metadata-boot';

/**
 * Same cadence as commodities ingestion: new items appear with a new snapshot, so
 * they get names within about 15 minutes. A run with nothing due is one indexed
 * query and no Blizzard calls.
 */
export const ITEM_METADATA_POLL_INTERVAL_MS = 15 * 60_000;
