import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  // Run onModuleDestroy hooks on SIGTERM/SIGINT (e.g. `docker compose stop`): BullMQ
  // workers finish their current step and Prisma closes its pool, instead of the
  // process being killed mid-write.
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
