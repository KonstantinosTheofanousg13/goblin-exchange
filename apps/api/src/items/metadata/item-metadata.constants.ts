/**
 * Names and timing for the item metadata job. It has its own queue so a long backfill never
 * delays ingestion, and fixed job ids so repeated requests queue only one run.
 */
export const ITEMS_QUEUE = 'items';
export const FILL_ITEM_METADATA_JOB = 'fill-item-metadata';
export const ITEM_METADATA_SCHEDULER_ID = 'item-metadata-poll';
export const ITEM_METADATA_BOOT_JOB_ID = 'item-metadata-boot';
export const ITEM_METADATA_AFTER_INGESTION_JOB_ID =
  'item-metadata-after-ingestion';

export const ITEM_METADATA_POLL_INTERVAL_MS = 15 * 60_000;
