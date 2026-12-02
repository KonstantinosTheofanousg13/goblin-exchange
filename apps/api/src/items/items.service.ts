/**
 * The sidebar category tree, built from the class/subclass names the item metadata job stores.
 * Item search with prices lives in MarketService.searchItems, next to the other price queries.
 */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { buildCategories, type Category } from './categories';

@Injectable()
export class ItemsService {
  constructor(private readonly prisma: PrismaService) {}

  async categories(): Promise<Category[]> {
    const groups = await this.prisma.item.groupBy({
      by: ['classId', 'className', 'subclassId', 'subclassName'],
      where: { classId: { not: null }, subclassId: { not: null } },
    });
    return buildCategories(
      groups.flatMap(({ classId, className, subclassId, subclassName }) =>
        classId === null || subclassId === null
          ? []
          : [{ classId, className, subclassId, subclassName }],
      ),
    );
  }
}
