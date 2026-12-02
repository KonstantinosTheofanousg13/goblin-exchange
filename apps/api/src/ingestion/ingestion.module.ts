/**
 * Wires up the commodities ingestion job (scheduler, worker, service). Only loads when
 * INGESTION_ENABLED is true. Imports ItemMetadataModule to queue a metadata run for new items.
 */
import {BullModule} from '@nestjs/bullmq';
import {Module} from '@nestjs/common';
import {BlizzardModule} from '../blizzard/blizzard.module';
import {ItemMetadataModule} from '../items/metadata/item-metadata.module';
import {INGESTION_QUEUE} from './ingestion.constants';
import {IngestionProcessor} from './ingestion.processor';
import {IngestionScheduler} from './ingestion.scheduler';
import {IngestionService} from './ingestion.service';

@Module({
    imports: [
        BlizzardModule,
        BullModule.registerQueue({name: INGESTION_QUEUE}),
        ItemMetadataModule,
    ],
    providers: [IngestionService, IngestionProcessor, IngestionScheduler],
})
export class IngestionModule {
}
