import type { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  const $queryRaw = jest.fn();
  const controller = new HealthController({
    $queryRaw,
  } as unknown as PrismaService);

  it('is ok when the database answers', async () => {
    $queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    await expect(controller.check()).resolves.toEqual({ status: 'ok' });
  });

  it('answers 503 when the database does not', async () => {
    $queryRaw.mockRejectedValue(new Error('connection refused'));

    await expect(controller.check()).rejects.toMatchObject({ status: 503 });
  });
});
