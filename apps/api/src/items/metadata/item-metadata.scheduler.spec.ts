import { getQueueToken } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  FILL_ITEM_METADATA_JOB,
  ITEM_METADATA_AFTER_INGESTION_JOB_ID,
  ITEM_METADATA_BOOT_JOB_ID,
  ITEM_METADATA_POLL_INTERVAL_MS,
  ITEM_METADATA_SCHEDULER_ID,
  ITEMS_QUEUE,
} from './item-metadata.constants';
import { ItemMetadataScheduler } from './item-metadata.scheduler';

describe('ItemMetadataScheduler', () => {
  const queue = { upsertJobScheduler: jest.fn(), add: jest.fn() };

  async function createScheduler() {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ItemMetadataScheduler,
        { provide: getQueueToken(ITEMS_QUEUE), useValue: queue },
      ],
    }).compile();
    return moduleRef.get(ItemMetadataScheduler);
  }

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('schedules the recurring metadata job on the items queue', async () => {
    const scheduler = await createScheduler();

    await scheduler.onApplicationBootstrap();

    expect(queue.upsertJobScheduler).toHaveBeenCalledWith(
      ITEM_METADATA_SCHEDULER_ID,
      { every: ITEM_METADATA_POLL_INTERVAL_MS },
      expect.objectContaining({
        name: FILL_ITEM_METADATA_JOB,
        opts: expect.objectContaining({ attempts: 3 }),
      }),
    );
  });

  it('queues a one-off run at boot, deduplicated by a fixed job id', async () => {
    const scheduler = await createScheduler();

    await scheduler.onApplicationBootstrap();

    expect(queue.add).toHaveBeenCalledWith(
      FILL_ITEM_METADATA_JOB,
      {},
      expect.objectContaining({
        jobId: ITEM_METADATA_BOOT_JOB_ID,
        removeOnComplete: true,
        removeOnFail: true,
      }),
    );
  });

  it('queues an extra run on request, deduplicated by the given job id', async () => {
    const scheduler = await createScheduler();

    await scheduler.requestRun(ITEM_METADATA_AFTER_INGESTION_JOB_ID);

    expect(queue.add).toHaveBeenCalledWith(
      FILL_ITEM_METADATA_JOB,
      {},
      expect.objectContaining({
        jobId: ITEM_METADATA_AFTER_INGESTION_JOB_ID,
        attempts: 3,
        removeOnComplete: true,
        removeOnFail: true,
      }),
    );
    expect(queue.upsertJobScheduler).not.toHaveBeenCalled();
  });
});
