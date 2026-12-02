/**
 * Every environment variable the app reads, validated once at startup, so a missing
 * or bad value fails the boot instead of a job hours later. Blizzard credentials
 * are required only while INGESTION_ENABLED is true.
 */
import { z } from 'zod';

const optionalString = z
  .string()
  .optional()
  .transform((value) => value?.trim() || undefined);

const ingestionEnabledSchema = z.stringbool().default(true);

export function isIngestionEnabled(
  env: Record<string, string | undefined>,
): boolean {
  return ingestionEnabledSchema.parse(env.INGESTION_ENABLED);
}

export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3000),

    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),

    INGESTION_ENABLED: ingestionEnabledSchema,
    BLIZZARD_CLIENT_ID: optionalString,
    BLIZZARD_CLIENT_SECRET: optionalString,
    BLIZZARD_REGION: z.enum(['eu']).default('eu'),
    BLIZZARD_COMMODITIES_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(120_000),
    BLIZZARD_ITEM_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(10_000),
  })
  .superRefine((env, ctx) => {
    if (!env.INGESTION_ENABLED) return;
    for (const key of [
      'BLIZZARD_CLIENT_ID',
      'BLIZZARD_CLIENT_SECRET',
    ] as const) {
      if (!env[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message:
            'Required while INGESTION_ENABLED is true. Set it in .env, or set INGESTION_ENABLED=false to run without ingestion',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;
