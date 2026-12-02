/**
 * Builds the auction house sidebar from the class/subclass pairs our items use, sorted by id.
 * Names are Blizzard's, stored on each item; an item not named yet gets a placeholder.
 */
export interface Subcategory {
  subclassId: number;
  name: string;
}

export interface Category {
  classId: number;
  name: string;
  subcategories: Subcategory[];
}

export interface ItemClassRow {
  classId: number;
  className: string | null;
  subclassId: number;
  subclassName: string | null;
}

export function buildCategories(rows: readonly ItemClassRow[]): Category[] {
  const sorted = [...rows].sort(
    (a, b) => a.classId - b.classId || a.subclassId - b.subclassId,
  );
  const byClass = new Map<number, Category>();
  for (const row of sorted) {
    let category = byClass.get(row.classId);
    if (!category) {
      category = { classId: row.classId, name: `Class ${row.classId}`, subcategories: [] };
      byClass.set(row.classId, category);
    }
    if (row.className) category.name = row.className;

    const subcategory = category.subcategories.find(
      (s) => s.subclassId === row.subclassId,
    );
    if (!subcategory) {
      category.subcategories.push({
        subclassId: row.subclassId,
        name: row.subclassName ?? `Subclass ${row.subclassId}`,
      });
    } else if (row.subclassName) {
      subcategory.name = row.subclassName;
    }
  }
  return [...byClass.values()];
}
