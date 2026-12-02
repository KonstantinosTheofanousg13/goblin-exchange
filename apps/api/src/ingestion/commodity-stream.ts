/**
 * Reads the huge commodities JSON one listing at a time (like Jackson's streaming parser)
 * and feeds each listing into CommodityAggregator, so memory stays flat.
 */
import { pipeline, type Readable } from 'node:stream';
import { pick } from 'stream-json/filters/pick.js';
import { streamArray } from 'stream-json/streamers/stream-array.js';
import { type CommodityAggregate, CommodityAggregator } from './commodity-aggregator';

export async function* readCommodityAuctions(
  body: Readable,
  onBytes?: (bytes: number) => void,
): AsyncGenerator<unknown> {
  const auctions = pipeline(
    body,
    async function* (source: AsyncIterable<Buffer>) {
      for await (const chunk of source) {
        onBytes?.(chunk.length);
        yield chunk;
      }
    },
    pick.withParserAsStream({ filter: 'auctions' }),
    streamArray.asStream(),
    () => {},
  );
  for await (const { value } of auctions as AsyncIterable<{ value: unknown }>) {
    yield value;
  }
}

export interface CommodityStreamResult extends CommodityAggregate {
  payloadBytes: number;
}

export async function aggregateCommodityStream(body: Readable): Promise<CommodityStreamResult> {
  const aggregator = new CommodityAggregator();
  let payloadBytes = 0;
  for await (const listing of readCommodityAuctions(body, (n) => (payloadBytes += n))) {
    aggregator.add(listing);
  }
  return { ...aggregator.finish(), payloadBytes };
}
