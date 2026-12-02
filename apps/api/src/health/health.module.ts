import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';

/** Registers the /api/health endpoint. */
@Module({ controllers: [HealthController] })
export class HealthModule {}
