import { buildCategories, TAXONOMY } from './categories';

describe('buildCategories', () => {
  it('keeps only the classes and subclasses that occur, in taxonomy order', () => {
    const { categories, unknown } = buildCategories([
      { classId: 15, subclassId: 0 }, // Miscellaneous > Junk
      { classId: 7, subclassId: 9 }, // Trade Goods > Herb
      { classId: 7, subclassId: 5 }, // Trade Goods > Cloth
      { classId: 0, subclassId: 1 }, // Consumables > Potions
    ]);

    expect(categories).toEqual([
      {
        classId: 0,
        name: 'Consumables',
        subcategories: [{ subclassId: 1, name: 'Potions' }],
      },
      {
        classId: 7,
        name: 'Trade Goods',
        subcategories: [
          { subclassId: 5, name: 'Cloth' },
          { subclassId: 9, name: 'Herb' },
        ],
      },
      {
        classId: 15,
        name: 'Miscellaneous',
        subcategories: [{ subclassId: 0, name: 'Junk' }],
      },
    ]);
    expect(unknown).toEqual([]);
  });

  it('ignores duplicate pairs', () => {
    const { categories } = buildCategories([
      { classId: 7, subclassId: 9 },
      { classId: 7, subclassId: 9 },
    ]);

    expect(categories[0].subcategories).toHaveLength(1);
  });

  it('returns no categories when no item has a class yet', () => {
    expect(buildCategories([])).toEqual({ categories: [], unknown: [] });
  });

  it('still shows pairs the taxonomy lacks, with placeholder names, and reports them', () => {
    const { categories, unknown } = buildCategories([
      { classId: 7, subclassId: 99 }, // new subclass of a known class
      { classId: 42, subclassId: 3 }, // new class
      { classId: 42, subclassId: 1 },
      { classId: 7, subclassId: 9 },
    ]);

    expect(categories).toEqual([
      {
        classId: 7,
        name: 'Trade Goods',
        subcategories: [
          { subclassId: 9, name: 'Herb' },
          { subclassId: 99, name: 'Subclass 99' },
        ],
      },
      {
        classId: 42,
        name: 'Class 42',
        subcategories: [
          { subclassId: 1, name: 'Subclass 1' },
          { subclassId: 3, name: 'Subclass 3' },
        ],
      },
    ]);
    expect(unknown).toEqual([
      { classId: 7, subclassId: 99 },
      { classId: 42, subclassId: 1 },
      { classId: 42, subclassId: 3 },
    ]);
  });

  it('has no duplicate class or subclass ids in the taxonomy', () => {
    const classIds = TAXONOMY.map((c) => c.classId);
    expect(new Set(classIds).size).toBe(classIds.length);
    for (const category of TAXONOMY) {
      const ids = category.subcategories.map((s) => s.subclassId);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
