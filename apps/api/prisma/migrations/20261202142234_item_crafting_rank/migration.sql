-- Crafting quality rank per item, derived from data because Blizzard's API doesn't expose it.
-- Each rank is a separate item with the same name and category; this view numbers them.
-- Rules (checked against the in-game auction house, see PR description):
--   * Only consumables, gems, trade goods and item enhancements (classes 0, 3, 7, 8)
--     from Dragonflight on (id >= 187000); older same-name items are not ranks.
--   * 3 versions = 3 ranks (Dragonflight / The War Within). Ordered by item level when the
--     levels differ; by id when they are equal, but only from The War Within on
--     (id >= 210000): Dragonflight ids are not always in rank order.
--   * 2 versions = 2 ranks (Midnight, id >= 235000), ordered by level, else by id.
--   * Anything else (incomplete sets, other group sizes) gets no rank.
CREATE VIEW "item_crafting_rank" AS
WITH grp AS (
  SELECT name, class_id, subclass_id,
         count(*)              AS n,
         count(DISTINCT level) AS levels,
         min(id)               AS min_id
  FROM item
  WHERE name IS NOT NULL
    AND class_id IN (0, 3, 7, 8)
    AND id >= 187000
  GROUP BY name, class_id, subclass_id
)
SELECT i.id AS item_id,
       row_number() OVER (
         PARTITION BY i.name, i.class_id, i.subclass_id
         ORDER BY CASE WHEN g.levels = g.n THEN i.level END, i.id
       )::int AS rank,
       g.n::int AS ranks
FROM item i
JOIN grp g USING (name, class_id, subclass_id)
WHERE i.id >= 187000
  AND ((g.n = 3 AND (g.levels = 3 OR g.min_id >= 210000))
    OR (g.n = 2 AND g.min_id >= 235000));
