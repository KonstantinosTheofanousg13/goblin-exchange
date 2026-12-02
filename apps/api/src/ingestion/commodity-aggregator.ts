/**
 * Turns one Blizzard snapshot (millions of listings) into one row per item: min price,
 * market price (average of the cheapest 15% of quantity), total quantity and listing count.
 */
import {z} from 'zod';

export const MARKET_DEPTH_PERCENT = 15;

const listingSchema = z.object({
    item: z.object({id: z.number().int().positive()}),
    quantity: z.number().int().positive(),
    unit_price: z.number().int().nonnegative(),
});

export interface ItemAggregate {
    itemId: number;
    minPrice: bigint;
    marketPrice: bigint;
    totalQuantity: number;
    listingCount: number;
}

export interface CommodityAggregate {
    auctionCount: number;
    invalidCount: number;
    items: ItemAggregate[];
}

interface ItemBook {
    levels: Map<number, number>;
    totalQuantity: number;
    listingCount: number;
}

export class CommodityAggregator {
    private readonly books = new Map<number, ItemBook>();
    private auctionCount = 0;
    private invalidCount = 0;

    add(raw: unknown): void {
        const parsed = listingSchema.safeParse(raw);
        if (!parsed.success) {
            this.invalidCount++;
            return;
        }
        const {item, quantity, unit_price: price} = parsed.data;

        let book = this.books.get(item.id);
        if (!book) {
            book = {levels: new Map(), totalQuantity: 0, listingCount: 0};
            this.books.set(item.id, book);
        }
        book.levels.set(price, (book.levels.get(price) ?? 0) + quantity);
        book.totalQuantity += quantity;
        book.listingCount++;
        this.auctionCount++;
    }

    finish(): CommodityAggregate {
        const items = [...this.books.entries()]
            .sort(([a], [b]) => a - b)
            .map(([itemId, book]) => summarize(itemId, book));
        return {
            auctionCount: this.auctionCount,
            invalidCount: this.invalidCount,
            items,
        };
    }
}

function summarize(itemId: number, book: ItemBook): ItemAggregate {
    const levels = [...book.levels.entries()].sort(([a], [b]) => a - b);

    const target = Math.max(1, Math.ceil((book.totalQuantity * MARKET_DEPTH_PERCENT) / 100));
    let remaining = target;
    let cost = 0n;
    for (const [price, quantity] of levels) {
        const take = Math.min(quantity, remaining);
        cost += BigInt(price) * BigInt(take);
        remaining -= take;
        if (remaining === 0) break;
    }

    return {
        itemId,
        minPrice: BigInt(levels[0][0]),
        marketPrice: divideRoundHalfUp(cost, BigInt(target)),
        totalQuantity: book.totalQuantity,
        listingCount: book.listingCount,
    };
}

function divideRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
    return (numerator * 2n + denominator) / (denominator * 2n);
}
