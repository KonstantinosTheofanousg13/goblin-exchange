import { Logger } from '@nestjs/common';
import type { BlizzardClient } from '../../blizzard/blizzard.client';
import type { PrismaService } from '../../prisma/prisma.service';
import { ItemClassNamesService } from './item-class-names.service';

describe('ItemClassNamesService', () => {
  const findMany = jest.fn();
  const updateMany = jest.fn();
  const fetchItemClass = jest.fn();
  const prisma = { item: { findMany, updateMany } } as unknown as PrismaService;
  const blizzard = { fetchItemClass } as unknown as BlizzardClient;
  const service = new ItemClassNamesService(prisma, blizzard);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    updateMany.mockResolvedValue({ count: 3 });
  });

  it('does nothing when every item already has its names', async () => {
    findMany.mockResolvedValue([]);

    await expect(service.backfill()).resolves.toBe(0);
    expect(fetchItemClass).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('fetches each class missing names once and fills class and subclass names', async () => {
    findMany.mockResolvedValue([{ classId: 7 }]);
    fetchItemClass.mockResolvedValue({
      id: 7,
      name: 'Tradeskill',
      subclasses: [
        { id: 9, name: 'Herb' },
        { id: 5, name: 'Cloth' },
      ],
    });

    await expect(service.backfill()).resolves.toBe(3);
    expect(fetchItemClass).toHaveBeenCalledTimes(1);
    expect(fetchItemClass).toHaveBeenCalledWith(7);
    expect(updateMany).toHaveBeenCalledWith({
      where: { classId: 7, className: null },
      data: { className: 'Tradeskill' },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { classId: 7, subclassId: 9, subclassName: null },
      data: { subclassName: 'Herb' },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { classId: 7, subclassId: 5, subclassName: null },
      data: { subclassName: 'Cloth' },
    });
  });

  it('skips a class Blizzard does not know (404)', async () => {
    findMany.mockResolvedValue([{ classId: 99 }]);
    fetchItemClass.mockResolvedValue(null);

    await expect(service.backfill()).resolves.toBe(0);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('on startup, logs a failure instead of crashing the boot', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn');
    findMany.mockResolvedValue([{ classId: 7 }]);
    fetchItemClass.mockRejectedValue(new Error('HTTP 503'));

    service.onApplicationBootstrap();
    await new Promise((resolve) => setImmediate(resolve));

    expect(warn).toHaveBeenCalledWith(expect.stringContaining('HTTP 503'));
  });
});
