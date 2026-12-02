import { Logger } from '@nestjs/common';
import type { BlizzardClient } from '../../blizzard/blizzard.client';
import type { PrismaService } from '../../prisma/prisma.service';
import { ItemLevelsService } from './item-levels.service';

describe('ItemLevelsService', () => {
  const queryRaw = jest.fn();
  const update = jest.fn();
  const fetchItem = jest.fn();
  const prisma = { $queryRaw: queryRaw, item: { update } } as unknown as PrismaService;
  const blizzard = { fetchItem } as unknown as BlizzardClient;
  const service = new ItemLevelsService(prisma, blizzard);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    update.mockResolvedValue({});
  });

  it('does nothing when no item sharing a name is missing its level', async () => {
    queryRaw.mockResolvedValue([]);

    await expect(service.backfill()).resolves.toBe(0);
    expect(fetchItem).not.toHaveBeenCalled();
  });

  it('fetches and stores the level of each item missing it', async () => {
    queryRaw.mockResolvedValue([{ id: 241298 }, { id: 241299 }]);
    fetchItem.mockImplementation((id: number) =>
      Promise.resolve({ id, level: id === 241298 ? 295 : 282 }),
    );

    await expect(service.backfill()).resolves.toBe(2);
    expect(update).toHaveBeenCalledWith({ where: { id: 241298 }, data: { level: 295 } });
    expect(update).toHaveBeenCalledWith({ where: { id: 241299 }, data: { level: 282 } });
  });

  it('skips items Blizzard does not know (404)', async () => {
    queryRaw.mockResolvedValue([{ id: 1 }]);
    fetchItem.mockResolvedValue(null);

    await expect(service.backfill()).resolves.toBe(0);
    expect(update).not.toHaveBeenCalled();
  });

  it('on startup, logs a failure instead of crashing the boot', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn');
    queryRaw.mockResolvedValue([{ id: 1 }]);
    fetchItem.mockRejectedValue(new Error('HTTP 503'));

    service.onApplicationBootstrap();
    await new Promise((resolve) => setImmediate(resolve));

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('HTTP 503'));
  });
});
