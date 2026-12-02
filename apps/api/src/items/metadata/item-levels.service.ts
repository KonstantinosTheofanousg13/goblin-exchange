/**
 * Startup backfill: stores the item level of items that share their name with others in the same
 * category (crafting quality ranks), because the level tells the ranks apart. Items fetched by the
 * metadata job since `level` was added already have it. Runs in the background; each item is saved
 * as soon as it's fetched, so a run that stops early continues on the next start.
 */
import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { BlizzardClient } from '../../blizzard/blizzard.client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ItemLevelsService implements OnApplicationBootstrap {
  private readonly logger = new Logger(ItemLevelsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly blizzard: BlizzardClient,
  ) {}

  onApplicationBootstrap(): void {
    void this.backfill().catch((error: unknown) =>
      this.logger.warn(
        `Item level backfill stopped (${(error as Error).message}); it continues on the next start`,
      ),
    );
  }

  async backfill(): Promise<number> {
    const ids = await this.findItemsMissingLevel();
    if (ids.length === 0) return 0;
    this.logger.log(`Fetching item levels for ${ids.length} items that share a name`);
    let stored = 0;
    for (const id of ids) {
      const details = await this.blizzard.fetchItem(id);
      if (!details) continue;
      await this.prisma.item.update({ where: { id }, data: { level: details.level } });
      stored++;
    }
    this.logger.log(`Stored item levels for ${stored} items`);
    return stored;
  }

  private async findItemsMissingLevel(): Promise<number[]> {
    const rows = await this.prisma.$queryRaw<{ id: number }[]>`
      SELECT i.id
      FROM item i
      WHERE i.level IS NULL
        AND i.name IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM item j
          WHERE j.id <> i.id
            AND j.name = i.name
            AND j.class_id IS NOT DISTINCT FROM i.class_id
            AND j.subclass_id IS NOT DISTINCT FROM i.subclass_id
        )
      ORDER BY i.id`;
    return rows.map((row) => row.id);
  }
}
