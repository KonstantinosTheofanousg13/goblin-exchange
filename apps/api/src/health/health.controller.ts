import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

/**
 * GET /api/health: for container healthchecks (Docker Compose waits for it before
 * starting the website). Healthy means the app is up and can query Postgres, like a
 * minimal Spring Boot actuator /health. Redis isn't checked: without it, BullMQ jobs
 * stall, but the API can still serve the data it has.
 */
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOkResponse({ description: 'The API is up and the database answers' })
  @ApiServiceUnavailableResponse({
    description: 'The database does not answer',
  })
  async check(): Promise<{ status: 'ok' }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException('Database unavailable');
    }
    return { status: 'ok' };
  }
}
