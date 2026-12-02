import { buildCategories, type ItemClassRow } from './categories';

const row = (
  classId: number,
  className: string | null,
  subclassId: number,
  subclassName: string | null,
): ItemClassRow => ({ classId, className, subclassId, subclassName });

describe('buildCategories', () => {
  it('groups subclasses under their class, sorted by id, with Blizzard names', () => {
    const categories = buildCategories([
      row(15, 'Miscellaneous', 0, 'Junk'),
      row(7, 'Tradeskill', 9, 'Herb'),
      row(7, 'Tradeskill', 5, 'Cloth'),
      row(0, 'Consumable', 1, 'Potion'),
    ]);

    expect(categories).toEqual([
      {
        classId: 0,
        name: 'Consumable',
        subcategories: [{ subclassId: 1, name: 'Potion' }],
      },
      {
        classId: 7,
        name: 'Tradeskill',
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
  });

  it('uses placeholders for items not named yet', () => {
    expect(buildCategories([row(42, null, 3, null)])).toEqual([
      {
        classId: 42,
        name: 'Class 42',
        subcategories: [{ subclassId: 3, name: 'Subclass 3' }],
      },
    ]);
  });

  it('prefers a real name when some items of the same pair are named and some are not', () => {
    const categories = buildCategories([
      row(7, null, 9, null),
      row(7, 'Tradeskill', 9, 'Herb'),
    ]);

    expect(categories).toEqual([
      {
        classId: 7,
        name: 'Tradeskill',
        subcategories: [{ subclassId: 9, name: 'Herb' }],
      },
    ]);
  });

  it('returns no categories when no item has a class yet', () => {
    expect(buildCategories([])).toEqual([]);
  });
});
