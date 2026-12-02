/**
 * Startup backfill: items whose metadata was fetched before class/subclass names were stored
 * get them from Blizzard's item-class endpoint (one call per class). Runs in the background,
 * so a Blizzard outage never blocks the boot, and does nothing once every item has its names.
 */
import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { BlizzardClient, type ItemClassDetails } from '../../blizzard/blizzard.client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ItemClassNamesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ItemClassNamesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly blizzard: BlizzardClient,
  ) {}

  onApplicationBootstrap(): void {
    void this.backfill().catch((error: unknown) =>
      this.logger.warn(
        `Class name backfill failed (${(error as Error).message}); it runs again on the next start`,
      ),
    );
  }

  async backfill(): Promise<number> {
    const classIds = await this.findClassesMissingNames();
    let updated = 0;
    for (const classId of classIds) {
      const itemClass = await this.blizzard.fetchItemClass(classId);
      if (itemClass) updated += await this.storeNames(itemClass);
    }
    if (updated > 0) {
      this.logger.log(
        `Backfilled class names for ${updated} items in ${classIds.length} classes`,
      );
    }
    return updated;
  }

  private async findClassesMissingNames(): Promise<number[]> {
    const rows = await this.prisma.item.findMany({
      where: {
        classId: { not: null },
        OR: [{ className: null }, { subclassName: null }],
      },
      distinct: ['classId'],
      select: { classId: true },
    });
    return rows.flatMap((row) => (row.classId === null ? [] : [row.classId]));
  }

  private async storeNames(itemClass: ItemClassDetails): Promise<number> {
    const { count } = await this.prisma.item.updateMany({
      where: { classId: itemClass.id, className: null },
      data: { className: itemClass.name },
    });
    for (const subclass of itemClass.subclasses) {
      await this.prisma.item.updateMany({
        where: {
          classId: itemClass.id,
          subclassId: subclass.id,
          subclassName: null,
        },
        data: { subclassName: subclass.name },
      });
    }
    return count;
  }
}
