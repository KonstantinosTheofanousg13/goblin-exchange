-- AlterTable
ALTER TABLE "item" ADD COLUMN     "level" INTEGER;

-- CreateIndex
CREATE INDEX "item_name_class_id_subclass_id_level_idx" ON "item"("name", "class_id", "subclass_id", "level");
