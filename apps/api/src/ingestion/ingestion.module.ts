import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { BlizzardModule } from '../blizzard/blizzard.module';
import { ItemMetadataModule } from '../items/metadata/item-metadata.module';
import { INGESTION_QUEUE } from './ingestion.constants';
import { IngestionProcessor } from './ingestion.processor';
import { IngestionScheduler } from './ingestion.scheduler';
import { IngestionService } from './ingestion.service';

@Module({
  imports: [
    BlizzardModule,
    BullModule.registerQueue({ name: INGESTION_QUEUE }),
    // For ItemMetadataScheduler: ingestion asks for a metadata run after new items.
    ItemMetadataModule,
  ],
  providers: [IngestionService, IngestionProcessor, IngestionScheduler],
  exports: [IngestionService],
})
export class IngestionModule {}
