/**
 * Auction house categories, keyed by Blizzard's item class and subclass ids (the
 * ids the item endpoint returns as `item_class.id` and `item_subclass.id`).
 *
 * The sidebar is built from the data: `buildCategories` keeps only the classes and
 * subclasses that items we have actually seen in commodity snapshots belong to. This
 * taxonomy only supplies names and display order, so it lists every class, including
 * ones that are realm auctions today (weapons, most armor): if Blizzard moves one to
 * the commodity market, it appears without a code change.
 *
 * Ids and names checked against GET /data/wow/item-class/index and
 * /data/wow/item-class/{id} (static-eu, en_GB) on 2026-11-28. Left out: the legacy
 * Projectile (6) and Quiver (11) classes and Blizzard's "RESERVED" placeholder
 * subclasses. Subclass names are Blizzard's. Class names are Blizzard's in plural
 * form, except where the auction house uses other wording: "Trade Goods" (Blizzard:
 * "Tradeskill"), "Profession Equipment" ("Profession") and "Quest Items" ("Quest").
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

/** A (class, subclass) pair that at least one known item belongs to. */
export interface ItemClassPair {
  classId: number;
  subclassId: number;
}

/** Display order: the main commodity classes first, Miscellaneous (the catch-all) last. */
export const TAXONOMY: readonly Category[] = [
  {
    classId: 0,
    name: 'Consumables',
    subcategories: [
      { subclassId: 1, name: 'Potions' },
      { subclassId: 2, name: 'Elixirs' },
      { subclassId: 3, name: 'Flasks & Phials' },
      { subclassId: 5, name: 'Food & Drink' },
      { subclassId: 7, name: 'Bandages' },
      { subclassId: 0, name: 'Explosives & Devices' },
      { subclassId: 9, name: 'Vantus Runes' },
      { subclassId: 10, name: 'Utility Curio' },
      { subclassId: 11, name: 'Combat Curio' },
      { subclassId: 12, name: 'Relic' },
      { subclassId: 8, name: 'Other' },
    ],
  },
  {
    classId: 3,
    name: 'Gems',
    subcategories: [
      { subclassId: 0, name: 'Intellect' },
      { subclassId: 1, name: 'Agility' },
      { subclassId: 2, name: 'Strength' },
      { subclassId: 3, name: 'Stamina' },
      { subclassId: 4, name: 'Spirit' },
      { subclassId: 5, name: 'Critical Strike' },
      { subclassId: 6, name: 'Mastery' },
      { subclassId: 7, name: 'Haste' },
      { subclassId: 8, name: 'Versatility' },
      { subclassId: 10, name: 'Multiple Stats' },
      { subclassId: 11, name: 'Artifact Relic' },
      { subclassId: 9, name: 'Other' },
    ],
  },
  {
    classId: 8,
    name: 'Item Enhancements',
    subcategories: [
      { subclassId: 0, name: 'Head' },
      { subclassId: 1, name: 'Neck' },
      { subclassId: 2, name: 'Shoulder' },
      { subclassId: 3, name: 'Cloak' },
      { subclassId: 4, name: 'Chest' },
      { subclassId: 5, name: 'Wrist' },
      { subclassId: 6, name: 'Hands' },
      { subclassId: 7, name: 'Waist' },
      { subclassId: 8, name: 'Legs' },
      { subclassId: 9, name: 'Feet' },
      { subclassId: 10, name: 'Finger' },
      { subclassId: 11, name: 'Weapon' },
      { subclassId: 12, name: 'Two-Handed Weapon' },
      { subclassId: 13, name: 'Shield/Off-hand' },
      { subclassId: 14, name: 'Misc' },
    ],
  },
  {
    classId: 7,
    name: 'Trade Goods',
    subcategories: [
      { subclassId: 5, name: 'Cloth' },
      { subclassId: 6, name: 'Leather' },
      { subclassId: 7, name: 'Metal & Stone' },
      { subclassId: 8, name: 'Cooking' },
      { subclassId: 9, name: 'Herb' },
      { subclassId: 12, name: 'Enchanting' },
      { subclassId: 16, name: 'Inscription' },
      { subclassId: 4, name: 'Jewelcrafting' },
      { subclassId: 1, name: 'Parts' },
      { subclassId: 10, name: 'Elemental' },
      { subclassId: 18, name: 'Optional Reagents' },
      { subclassId: 19, name: 'Finishing Reagents' },
      { subclassId: 11, name: 'Other' },
    ],
  },
  {
    classId: 5,
    name: 'Reagents',
    subcategories: [
      { subclassId: 0, name: 'Reagent' },
      { subclassId: 1, name: 'Keystone' },
      { subclassId: 2, name: 'Context Token' },
    ],
  },
  {
    classId: 16,
    name: 'Glyphs',
    subcategories: [
      { subclassId: 6, name: 'Death Knight' },
      { subclassId: 12, name: 'Demon Hunter' },
      { subclassId: 11, name: 'Druid' },
      { subclassId: 3, name: 'Hunter' },
      { subclassId: 8, name: 'Mage' },
      { subclassId: 10, name: 'Monk' },
      { subclassId: 2, name: 'Paladin' },
      { subclassId: 5, name: 'Priest' },
      { subclassId: 4, name: 'Rogue' },
      { subclassId: 7, name: 'Shaman' },
      { subclassId: 9, name: 'Warlock' },
      { subclassId: 1, name: 'Warrior' },
    ],
  },
  {
    classId: 9,
    name: 'Recipes',
    subcategories: [
      { subclassId: 0, name: 'Book' },
      { subclassId: 1, name: 'Leatherworking' },
      { subclassId: 2, name: 'Tailoring' },
      { subclassId: 3, name: 'Engineering' },
      { subclassId: 4, name: 'Blacksmithing' },
      { subclassId: 5, name: 'Cooking' },
      { subclassId: 6, name: 'Alchemy' },
      { subclassId: 7, name: 'First Aid' },
      { subclassId: 8, name: 'Enchanting' },
      { subclassId: 9, name: 'Fishing' },
      { subclassId: 10, name: 'Jewelcrafting' },
      { subclassId: 11, name: 'Inscription' },
    ],
  },
  {
    classId: 19,
    name: 'Profession Equipment',
    subcategories: [
      { subclassId: 0, name: 'Blacksmithing' },
      { subclassId: 1, name: 'Leatherworking' },
      { subclassId: 2, name: 'Alchemy' },
      { subclassId: 3, name: 'Herbalism' },
      { subclassId: 4, name: 'Cooking' },
      { subclassId: 5, name: 'Mining' },
      { subclassId: 6, name: 'Tailoring' },
      { subclassId: 7, name: 'Engineering' },
      { subclassId: 8, name: 'Enchanting' },
      { subclassId: 9, name: 'Fishing' },
      { subclassId: 10, name: 'Skinning' },
      { subclassId: 11, name: 'Jewelcrafting' },
      { subclassId: 12, name: 'Inscription' },
      { subclassId: 13, name: 'Archaeology' },
    ],
  },
  {
    classId: 20,
    name: 'Housing',
    subcategories: [
      { subclassId: 0, name: 'Decor' },
      { subclassId: 1, name: 'Housing Dye' },
      { subclassId: 2, name: 'Room' },
      { subclassId: 3, name: 'Room Customization' },
      { subclassId: 4, name: 'Exterior Customization' },
      { subclassId: 5, name: 'Service Item' },
    ],
  },
  {
    classId: 1,
    name: 'Containers',
    subcategories: [
      { subclassId: 0, name: 'Bag' },
      { subclassId: 1, name: 'Soul Bag' },
      { subclassId: 2, name: 'Herb Bag' },
      { subclassId: 3, name: 'Enchanting Bag' },
      { subclassId: 4, name: 'Engineering Bag' },
      { subclassId: 5, name: 'Gem Bag' },
      { subclassId: 6, name: 'Mining Bag' },
      { subclassId: 7, name: 'Leatherworking Bag' },
      { subclassId: 8, name: 'Inscription Bag' },
      { subclassId: 9, name: 'Tackle Box' },
      { subclassId: 10, name: 'Cooking Bag' },
      { subclassId: 11, name: 'Reagent Bag' },
    ],
  },
  {
    classId: 4,
    name: 'Armor',
    subcategories: [
      { subclassId: 1, name: 'Cloth' },
      { subclassId: 2, name: 'Leather' },
      { subclassId: 3, name: 'Mail' },
      { subclassId: 4, name: 'Plate' },
      { subclassId: 6, name: 'Shield' },
      { subclassId: 5, name: 'Cosmetic' },
      { subclassId: 7, name: 'Libram' },
      { subclassId: 8, name: 'Idol' },
      { subclassId: 9, name: 'Totem' },
      { subclassId: 10, name: 'Sigil' },
      { subclassId: 11, name: 'Relic' },
      { subclassId: 0, name: 'Miscellaneous' },
    ],
  },
  {
    classId: 2,
    name: 'Weapons',
    subcategories: [
      // Blizzard names one- and two-handed variants the same ("Axe", "Axe"); told apart here.
      { subclassId: 0, name: 'One-Handed Axe' },
      { subclassId: 1, name: 'Two-Handed Axe' },
      { subclassId: 4, name: 'One-Handed Mace' },
      { subclassId: 5, name: 'Two-Handed Mace' },
      { subclassId: 7, name: 'One-Handed Sword' },
      { subclassId: 8, name: 'Two-Handed Sword' },
      { subclassId: 9, name: 'Warglaives' },
      { subclassId: 15, name: 'Dagger' },
      { subclassId: 13, name: 'Fist Weapon' },
      { subclassId: 6, name: 'Polearm' },
      { subclassId: 10, name: 'Staff' },
      { subclassId: 17, name: 'Spear' },
      { subclassId: 2, name: 'Bow' },
      { subclassId: 18, name: 'Crossbow' },
      { subclassId: 3, name: 'Gun' },
      { subclassId: 16, name: 'Thrown' },
      { subclassId: 19, name: 'Wand' },
      { subclassId: 20, name: 'Fishing Pole' },
      { subclassId: 11, name: 'Bear Claws' },
      { subclassId: 12, name: 'Cat Claws' },
      { subclassId: 14, name: 'Miscellaneous' },
    ],
  },
  {
    classId: 17,
    name: 'Battle Pets',
    subcategories: [{ subclassId: 0, name: 'Battle Pet' }],
  },
  {
    classId: 13,
    name: 'Keys',
    subcategories: [
      { subclassId: 0, name: 'Key' },
      { subclassId: 1, name: 'Lockpick' },
    ],
  },
  {
    classId: 12,
    name: 'Quest Items',
    subcategories: [{ subclassId: 0, name: 'Quest' }],
  },
  {
    classId: 18,
    name: 'WoW Token',
    subcategories: [{ subclassId: 0, name: 'WoW Token' }],
  },
  {
    classId: 15,
    name: 'Miscellaneous',
    subcategories: [
      { subclassId: 0, name: 'Junk' },
      { subclassId: 1, name: 'Reagent' },
      { subclassId: 2, name: 'Companion Pets' },
      { subclassId: 3, name: 'Holiday' },
      { subclassId: 5, name: 'Mount' },
      { subclassId: 6, name: 'Mount Equipment' },
      { subclassId: 4, name: 'Other' },
    ],
  },
];

export interface BuiltCategories {
  categories: Category[];
  /** Pairs found in the data but missing from TAXONOMY (shown with placeholder names). */
  unknown: ItemClassPair[];
}

/**
 * The sidebar tree for the given pairs: TAXONOMY's classes and subclasses in its
 * order, keeping only those that occur in `present`. Pairs TAXONOMY doesn't know
 * (e.g. a class added by a new expansion) still show up, after the known classes
 * and with placeholder names, so no items become unreachable; the caller logs them
 * so the taxonomy can be updated.
 */
export function buildCategories(
  present: readonly ItemClassPair[],
): BuiltCategories {
  const subclassesByClass = new Map<number, Set<number>>();
  for (const { classId, subclassId } of present) {
    const subclasses = subclassesByClass.get(classId) ?? new Set<number>();
    subclasses.add(subclassId);
    subclassesByClass.set(classId, subclasses);
  }

  const categories: Category[] = [];
  const unknown: ItemClassPair[] = [];
  const knownClasses = new Map(TAXONOMY.map((c) => [c.classId, c]));

  for (const category of TAXONOMY) {
    const subclasses = subclassesByClass.get(category.classId);
    if (!subclasses) continue;
    const known = new Set(category.subcategories.map((s) => s.subclassId));
    const extra = [...subclasses]
      .filter((id) => !known.has(id))
      .sort((a, b) => a - b);
    unknown.push(
      ...extra.map((subclassId) => ({ classId: category.classId, subclassId })),
    );
    categories.push({
      classId: category.classId,
      name: category.name,
      subcategories: [
        ...category.subcategories.filter((s) => subclasses.has(s.subclassId)),
        ...extra.map((id) => ({ subclassId: id, name: `Subclass ${id}` })),
      ],
    });
  }

  const unknownClasses = [...subclassesByClass.keys()]
    .filter((id) => !knownClasses.has(id))
    .sort((a, b) => a - b);
  for (const classId of unknownClasses) {
    const subclassIds = [...subclassesByClass.get(classId)!].sort(
      (a, b) => a - b,
    );
    unknown.push(...subclassIds.map((subclassId) => ({ classId, subclassId })));
    categories.push({
      classId,
      name: `Class ${classId}`,
      subcategories: subclassIds.map((id) => ({
        subclassId: id,
        name: `Subclass ${id}`,
      })),
    });
  }

  return { categories, unknown };
}
