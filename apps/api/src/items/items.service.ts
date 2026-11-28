import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildCategories, type Category } from './categories';

export interface ItemSearchResult {
  id: number;
  name: string | null;
  icon: string | null;
  quality: string | null;
  classId: number | null;
  subclassId: number | null;
}

export interface ItemFilter {
  search?: string;
  classId?: number;
  subclassId?: number;
}

/**
 * Item metadata: search and the category tree. Names and classes are filled in
 * from Blizzard by the item metadata job, so both only see items it has looked up.
 */
@Injectable()
export class ItemsService {
  private readonly logger = new Logger(ItemsService.name);
  /** Unknown class/subclass pairs already warned about (warn once, not per request). */
  private readonly warnedUnknown = new Set<string>();

  constructor(private readonly prisma: PrismaService) {}

  /**
   * The sidebar tree: only the classes and subclasses that at least one known item
   * belongs to. Every item row comes from a commodity snapshot, so this is "what the
   * commodity market actually has", with no empty categories. One GROUP BY on the
   * (class_id, subclass_id) index, about 200 groups.
   */
  async categories(): Promise<Category[]> {
    const groups = await this.prisma.item.groupBy({
      by: ['classId', 'subclassId'],
      where: { classId: { not: null }, subclassId: { not: null } },
    });
    const { categories, unknown } = buildCategories(
      groups.flatMap(({ classId, subclassId }) =>
        classId === null || subclassId === null
          ? []
          : [{ classId, subclassId }],
      ),
    );
    for (const { classId, subclassId } of unknown) {
      const key = `${classId}/${subclassId}`;
      if (this.warnedUnknown.has(key)) continue;
      this.warnedUnknown.add(key);
      this.logger.warn(
        `Items use class/subclass ${key}, which isn't in TAXONOMY (categories.ts); shown with a placeholder name`,
      );
    }
    return categories;
  }

  /**
   * Items by name (case-insensitive substring, ILIKE; fine for ~10k items) and/or
   * category. Filters combine with AND, so you can search within a category.
   */
  search(filter: ItemFilter, limit: number): Promise<ItemSearchResult[]> {
    return this.prisma.item.findMany({
      where: {
        name: filter.search
          ? { contains: filter.search, mode: 'insensitive' }
          : undefined,
        classId: filter.classId,
        subclassId: filter.subclassId,
      },
      select: {
        id: true,
        name: true,
        icon: true,
        quality: true,
        classId: true,
        subclassId: true,
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      take: limit,
    });
  }
}
