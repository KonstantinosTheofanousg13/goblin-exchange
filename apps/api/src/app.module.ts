import { BullModule } from '@nestjs/bullmq';
import {
  Logger,
  type MiddlewareConsumer,
  Module,
  type NestModule,
  type Type,
} from '@nestjs/common';
import { ConditionalModule, ConfigModule, ConfigService } from '@nestjs/config';
import { ResilienceModule } from '@nestjs/resilience';
import { RequestLoggingMiddleware } from './common/request-logging.middleware';
import { blizzardConfig } from './config/blizzard.config';
import { type Env, envSchema, isIngestionEnabled } from './config/env.schema';
import { HealthModule } from './health/health.module';
import { IngestionModule } from './ingestion/ingestion.module';
import { ItemMetadataModule } from './items/metadata/item-metadata.module';
import { ItemsModule } from './items/items.module';
import { MarketModule } from './market/market.module';
import { PrismaModule } from './prisma/prisma.module';

/** Registers a Blizzard-polling module only when INGESTION_ENABLED is true. */
function whenIngestionEnabled(module: Type, description: string) {
  return ConditionalModule.registerWhen(
    module,
    (env) => {
      const enabled = isIngestionEnabled(env);
      if (!enabled) {
        new Logger(module.name).warn(
          `INGESTION_ENABLED=false: ${description} is not running on this instance`,
        );
      }
      return enabled;
    },
    { debug: false },
  );
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // npm runs workspace scripts from apps/api, but .env lives at the repo root.
      envFilePath: ['.env', '../../.env'],
      validationSchema: envSchema,
      load: [blizzardConfig],
    }),
    // Global: lets any module create retry/timeout/circuit-breaker policies.
    ResilienceModule.forRoot(),
    // Shared Redis connection for every BullMQ queue and worker.
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        connection: { url: config.get('REDIS_URL', { infer: true }) },
        prefix: 'goblin',
      }),
    }),
    PrismaModule,
    // Like Spring's @ConditionalOnProperty: with INGESTION_ENABLED=false these modules
    // (queues, schedulers and workers) aren't registered at all, so this instance never
    // touches their queues: it neither changes the schedules nor takes jobs.
    whenIngestionEnabled(IngestionModule, 'commodities ingestion'),
    whenIngestionEnabled(ItemMetadataModule, 'item metadata lookup'),
    MarketModule,
    ItemsModule,
    HealthModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Every route; the 'api' global prefix is applied on top.
    consumer.apply(RequestLoggingMiddleware).forRoutes('{*path}');
  }
}
