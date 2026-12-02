import { Module } from '@nestjs/common';
import { BlizzardAuthService } from './blizzard-auth.service';
import { BlizzardClient } from './blizzard.client';
import {
  BLIZZARD_RESILIENCE_OPTIONS,
  blizzardResilienceOptions,
} from './blizzard.resilience';

@Module({
  providers: [
    BlizzardAuthService,
    BlizzardClient,
    { provide: BLIZZARD_RESILIENCE_OPTIONS, useValue: blizzardResilienceOptions },
  ],
  exports: [BlizzardClient],
})
export class BlizzardModule {}
