import { Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { ITEM_METADATA_AFTER_INGESTION_JOB_ID } from '../items/metadata/item-metadata.constants';
import type { ItemMetadataScheduler } from '../items/metadata/item-metadata.scheduler';
import { INGEST_COMMODITIES_JOB } from './ingestion.constants';
import { IngestionProcessor } from './ingestion.processor';
import type { IngestionResult, IngestionService } from './ingestion.service';

describe('IngestionProcessor', () => {
  // Plain constructor injection with mocks: no Nest container needed for this one.
  const ingestion = { ingestCommodities: jest.fn() };
  const itemMetadata = { requestRun: jest.fn() };
  const processor = new IngestionProcessor(
    ingestion as unknown as IngestionService,
    itemMetadata as unknown as ItemMetadataScheduler,
  );
  const job = { name: INGEST_COMMODITIES_JOB } as Job;

  const ingested = (newItems: number): IngestionResult => ({
    status: 'ingested',
    snapshotId: 1,
    lastModified: new Date('2026-11-28T14:22:59Z'),
    items: 11_380,
    newItems,
    auctions: 201_211,
    invalid: 0,
    payloadBytes: 18_000_000,
    durationMs: 4_200,
  });

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('runs commodities ingestion for its job', async () => {
    ingestion.ingestCommodities.mockResolvedValue({ status: 'not-modified' });

    await expect(processor.process(job)).resolves.toEqual({ status: 'not-modified' });
  });

  it('asks for an item metadata run right away when the snapshot added new items', async () => {
    ingestion.ingestCommodities.mockResolvedValue(ingested(11_380));

    await processor.process(job);

    expect(itemMetadata.requestRun).toHaveBeenCalledWith(ITEM_METADATA_AFTER_INGESTION_JOB_ID);
  });

  it.each<[string, IngestionResult]>([
    ['no new items', ingested(0)],
    ['no new snapshot', { status: 'not-modified' }],
    ['a snapshot already stored', { status: 'unchanged', lastModified: new Date() }],
  ])('leaves item metadata to the schedule after %s', async (_, result) => {
    ingestion.ingestCommodities.mockResolvedValue(result);

    await processor.process(job);

    expect(itemMetadata.requestRun).not.toHaveBeenCalled();
  });

  it('still succeeds when the metadata run cannot be queued', async () => {
    ingestion.ingestCommodities.mockResolvedValue(ingested(5));
    itemMetadata.requestRun.mockRejectedValue(new Error('Redis unavailable'));

    // The snapshot is stored: failing here would retry the whole ingestion for nothing.
    await expect(processor.process(job)).resolves.toMatchObject({ status: 'ingested' });
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });

  it('fails unknown jobs without retrying', async () => {
    await expect(processor.process({ name: 'something-else' } as Job)).rejects.toMatchObject({
      name: 'UnrecoverableError',
    });
  });
});
