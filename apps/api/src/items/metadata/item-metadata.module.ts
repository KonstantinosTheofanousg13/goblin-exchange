/**
 * Wires up the item metadata job (scheduler, worker, service). Kept apart from ItemsModule
 * (the read API) because it only loads when INGESTION_ENABLED is true.
 */
import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { BlizzardModule } from '../../blizzard/blizzard.module';
import { ItemClassNamesService } from './item-class-names.service';
import { ItemLevelsService } from './item-levels.service';
import { ITEMS_QUEUE } from './item-metadata.constants';
import { ItemMetadataProcessor } from './item-metadata.processor';
import { ItemMetadataScheduler } from './item-metadata.scheduler';
import { ItemMetadataService } from './item-metadata.service';

@Module({
  imports: [BlizzardModule, BullModule.registerQueue({ name: ITEMS_QUEUE })],
  providers: [
    ItemMetadataService,
    ItemClassNamesService,
    ItemLevelsService,
    ItemMetadataProcessor,
    ItemMetadataScheduler,
  ],
  exports: [ItemMetadataScheduler],
})
export class ItemMetadataModule {}
