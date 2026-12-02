import type { ApiOkResponse } from '@nestjs/swagger';
import { z } from 'zod';

/** The schema type @ApiOkResponse accepts (not exported by the package). */
type SchemaObject = Extract<
  NonNullable<Parameters<typeof ApiOkResponse>[0]>,
  { schema: unknown }
>['schema'];

/** Zod → OpenAPI schema for @ApiOkResponse, since return types are erased at runtime. */
export function openApi(schema: z.ZodType): SchemaObject {
  return z.toJSONSchema(schema, {
    target: 'openapi-3.0',
    io: 'output',
  }) as SchemaObject;
}
