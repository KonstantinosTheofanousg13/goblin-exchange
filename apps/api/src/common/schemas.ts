import {z} from 'zod';

/** Price in copper, sent as a string: JSON can't hold BigInt, and numbers lose precision. */
export const copperSchema = z
    .string()
    .regex(/^\d+$/)
    .describe('Price in copper (1 gold = 10,000 copper), as a string');

export const isoDateSchema = z.iso
    .datetime()
    .describe('ISO 8601 timestamp (UTC)');

export const craftingRankFields = {
    craftingRank: z.number().int().nullable().describe('Crafting quality rank (1 = lowest); null if the item has none'),
    craftingRanks: z.number().int().nullable().describe('How many ranks the item has: 2 (Midnight) or 3'),
};
