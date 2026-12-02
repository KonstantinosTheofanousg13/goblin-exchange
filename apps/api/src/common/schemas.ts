import {z} from 'zod';

/** Price in copper, sent as a string: JSON can't hold BigInt, and numbers lose precision. */
export const copperSchema = z
    .string()
    .regex(/^\d+$/)
    .describe('Price in copper (1 gold = 10,000 copper), as a string');

export const isoDateSchema = z.iso
    .datetime()
    .describe('ISO 8601 timestamp (UTC)');
