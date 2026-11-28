import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { BlizzardModule } from '../../blizzard/blizzard.module';
import { ITEMS_QUEUE } from './item-metadata.constants';
import { ItemMetadataProcessor } from './item-metadata.processor';
import { ItemMetadataScheduler } from './item-metadata.scheduler';
import { ItemMetadataService } from './item-metadata.service';

/**
 * The background job that fills in item metadata from Blizzard. Separate from
 * ItemsModule (the read API), because it only runs where INGESTION_ENABLED is true,
 * like IngestionModule: it needs Blizzard credentials and owns a schedule.
 */
@Module({
  imports: [BlizzardModule, BullModule.registerQueue({ name: ITEMS_QUEUE })],
  providers: [
    ItemMetadataService,
    ItemMetadataProcessor,
    ItemMetadataScheduler,
  ],
  // IngestionModule asks for a run after storing new items.
  exports: [ItemMetadataScheduler],
})
export class ItemMetadataModule {}
