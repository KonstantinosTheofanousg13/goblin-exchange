/**
 * Item reads for the API: the sidebar category tree and item search (by name and/or category).
 * Names and classes come from the item metadata job, so both only see items it has looked up.
 */
import { Injectable } from '@nestjs/common';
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
