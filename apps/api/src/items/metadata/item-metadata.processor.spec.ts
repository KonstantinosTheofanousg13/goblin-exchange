import type { Job } from 'bullmq';
import { FILL_ITEM_METADATA_JOB } from './item-metadata.constants';
import { ItemMetadataProcessor } from './item-metadata.processor';
import type { ItemMetadataService } from './item-metadata.service';

describe('ItemMetadataProcessor', () => {
  const metadata = { fillMissingMetadata: jest.fn() };
  const processor = new ItemMetadataProcessor(
    metadata as unknown as ItemMetadataService,
  );

  it('runs the metadata lookup for its job', async () => {
    const result = {
      checked: 0,
      filled: 0,
      notFound: 0,
      failed: 0,
      durationMs: 1,
    };
    metadata.fillMissingMetadata.mockResolvedValue(result);

    await expect(
      processor.process({ name: FILL_ITEM_METADATA_JOB } as Job),
    ).resolves.toEqual(result);
  });

  it('fails unknown jobs without retrying', async () => {
    await expect(
      processor.process({ name: 'something-else' } as Job),
    ).rejects.toMatchObject({ name: 'UnrecoverableError' });
  });
});
