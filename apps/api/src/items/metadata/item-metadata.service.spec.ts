import { Logger } from '@nestjs/common';
import type {
  BlizzardClient,
  ItemDetails,
} from '../../blizzard/blizzard.client';
import { BlizzardApiError } from '../../blizzard/blizzard.errors';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  ItemMetadataService,
  METADATA_BATCH_SIZE,
  METADATA_CONCURRENCY,
  METADATA_RECHECK_AFTER_MS,
} from './item-metadata.service';

const details = (id: number): ItemDetails => ({
  id,
  name: `Item ${id}`,
  level: 70,
  quality: 'COMMON',
  classId: 7,
  className: 'Tradeskill',
  subclassId: 9,
  subclassName: 'Herb',
  mediaId: id + 1000,
});
const iconUrl = (mediaId: number) =>
  `https://render.worldofwarcraft.com/eu/icons/56/${mediaId}.jpg`;

describe('ItemMetadataService', () => {
  const findMany = jest.fn();
  const update = jest.fn();
  const fetchItem = jest.fn();
  const fetchItemIcon = jest.fn();
  const prisma = { item: { findMany, update } } as unknown as PrismaService;
  const blizzard = { fetchItem, fetchItemIcon } as unknown as BlizzardClient;
  const service = new ItemMetadataService(prisma, blizzard);

  /** findMany returns these pages in order, then an empty page. */
  function duePages(...pages: number[][]) {
    for (const page of pages) {
      findMany.mockResolvedValueOnce(page.map((id) => ({ id })));
    }
    findMany.mockResolvedValue([]);
  }

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    fetchItem.mockImplementation((id: number) => Promise.resolve(details(id)));
    fetchItemIcon.mockImplementation((mediaId: number) =>
      Promise.resolve(iconUrl(mediaId)),
    );
    update.mockResolvedValue({});
  });

  afterEach(() => jest.restoreAllMocks());

  it('fills name, quality, class, subclass and icon, and records the lookup time', async () => {
    duePages([42]);

    const result = await service.fillMissingMetadata();

    expect(fetchItemIcon).toHaveBeenCalledWith(1042);
    expect(update).toHaveBeenCalledWith({
      where: { id: 42 },
      data: {
        name: 'Item 42',
        quality: 'COMMON',
        classId: 7,
        className: 'Tradeskill',
        subclassId: 9,
        subclassName: 'Herb',
        level: 70,
        icon: iconUrl(1042),
        metadataCheckedAt: expect.any(Date),
      },
    });
    expect(result).toMatchObject({
      checked: 1,
      filled: 1,
      notFound: 0,
      failed: 0,
    });
  });

  it('asks only for nameless items never looked up or last looked up over a week ago', async () => {
    duePages();
    const now = new Date('2026-11-28T12:00:00Z');
    jest.useFakeTimers({ now, doNotFake: ['performance'] });

    try {
      await service.fillMissingMetadata();
    } finally {
      jest.useRealTimers();
    }

    expect(findMany).toHaveBeenCalledWith({
      where: {
        id: { gt: 0 },
        name: null,
        OR: [
          { metadataCheckedAt: null },
          {
            metadataCheckedAt: {
              lt: new Date(now.getTime() - METADATA_RECHECK_AFTER_MS),
            },
          },
        ],
      },
      orderBy: { id: 'asc' },
      take: METADATA_BATCH_SIZE,
      select: { id: true },
    });
  });

  it('pages through all due items by id until none are left', async () => {
    duePages([1, 2], [5, 9]);

    const result = await service.fillMissingMetadata();

    expect(findMany).toHaveBeenCalledTimes(3);
    expect(findMany.mock.calls[1][0].where.id).toEqual({ gt: 2 });
    expect(findMany.mock.calls[2][0].where.id).toEqual({ gt: 9 });
    expect(result.checked).toBe(4);
  });

  it('remembers unknown items (404) without fetching an icon', async () => {
    duePages([7]);
    fetchItem.mockResolvedValue(null);

    const result = await service.fillMissingMetadata();

    expect(fetchItemIcon).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { metadataCheckedAt: expect.any(Date) },
    });
    expect(result).toMatchObject({ checked: 1, filled: 0, notFound: 1 });
  });

  it('stores an item without an icon when it has none', async () => {
    duePages([3]);
    fetchItemIcon.mockResolvedValue(null);

    await service.fillMissingMetadata();

    expect(update.mock.calls[0][0].data).toMatchObject({
      name: 'Item 3',
      icon: null,
    });
  });

  it.each([
    ['an unexpected response shape', new BlizzardApiError('bad shape')],
    ['a 403', new BlizzardApiError('forbidden', 403)],
  ])(
    'skips an item after %s, records the attempt, and carries on',
    async (_, error) => {
      duePages([1, 2]);
      fetchItem.mockImplementation((id: number) =>
        id === 1 ? Promise.reject(error) : Promise.resolve(details(id)),
      );

      const result = await service.fillMissingMetadata();

      expect(update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { metadataCheckedAt: expect.any(Date) },
      });
      expect(result).toMatchObject({ checked: 2, filled: 1, failed: 1 });
    },
  );

  it.each([
    ['a 503', new BlizzardApiError('unavailable', 503)],
    ['a 429', new BlizzardApiError('rate limited', 429)],
    ['a network error', new TypeError('fetch failed')],
    ['a rate limiter rejection', new Error('rate limit wait exceeded')],
  ])(
    'ends the run on %s, keeping the items already stored',
    async (_, error) => {
      const ids = Array.from({ length: 20 }, (_, i) => i + 1);
      duePages(ids);
      fetchItem.mockImplementation((id: number) =>
        id === 5 ? Promise.reject(error) : Promise.resolve(details(id)),
      );

      await expect(service.fillMissingMetadata()).rejects.toBe(error);

      // Items 1–4 and the ones already in flight are stored; the rest are left for the retry.
      expect(update).not.toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 5 } }),
      );
      expect(update.mock.calls.length).toBeGreaterThanOrEqual(4);
      expect(update.mock.calls.length).toBeLessThan(ids.length - 1);
      expect(findMany).toHaveBeenCalledTimes(1);
    },
  );

  it(`looks up at most ${METADATA_CONCURRENCY} items at a time`, async () => {
    duePages(Array.from({ length: 12 }, (_, i) => i + 1));
    let inFlight = 0;
    let maxInFlight = 0;
    fetchItem.mockImplementation(async (id: number) => {
      maxInFlight = Math.max(maxInFlight, ++inFlight);
      await new Promise((resolve) => setTimeout(resolve, 2));
      inFlight--;
      return details(id);
    });

    const result = await service.fillMissingMetadata();

    expect(maxInFlight).toBe(METADATA_CONCURRENCY);
    expect(result.filled).toBe(12);
  });
});
