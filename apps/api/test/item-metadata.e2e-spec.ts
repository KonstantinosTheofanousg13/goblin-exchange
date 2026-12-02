import { Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ResilienceModule } from '@nestjs/resilience';
import { Test } from '@nestjs/testing';
import { BlizzardModule } from '../src/blizzard/blizzard.module';
import { BLIZZARD_RESILIENCE_OPTIONS } from '../src/blizzard/blizzard.resilience';
import {
  blizzardConfig,
  type BlizzardConfig,
} from '../src/config/blizzard.config';
import { envSchema } from '../src/config/env.schema';
import { ItemMetadataService } from '../src/items/metadata/item-metadata.service';
import { PrismaModule } from '../src/prisma/prisma.module';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  FakeHttpServer,
  type RecordedRequest,
} from './support/fake-http-server';

const DAY_MS = 24 * 60 * 60_000;
const ITEM_PATH =
  /^\/data\/wow\/item\/(\d+)\?namespace=static-eu&locale=en_GB$/;
const MEDIA_PATH =
  /^\/data\/wow\/media\/item\/(\d+)\?namespace=static-eu&locale=en_GB$/;
const iconUrl = (mediaId: number) =>
  `https://render.worldofwarcraft.com/eu/icons/56/inv_${mediaId}.jpg`;

/**
 * The metadata job end to end: fake Blizzard (local HTTP server) → real BlizzardClient
 * and resilience policy → real Postgres (the e2e test database). No BullMQ: the
 * service is driven directly, like the ingestion e2e test.
 */
describe('Item metadata (e2e)', () => {
  const BASE = 920_000_000 + (process.pid % 1_000_000) * 10;
  const FILLED = BASE; // nameless, never looked up
  const UNKNOWN = BASE + 1; // Blizzard answers 404
  const NAMED = BASE + 2; // already has a name
  const RECENT = BASE + 3; // nameless, looked up 2 days ago
  const STALE = BASE + 4; // nameless, looked up 8 days ago
  const ALL = [FILLED, UNKNOWN, NAMED, RECENT, STALE];
  /** The items this fake Blizzard knows. Anything else gets a 404. */
  const KNOWN = new Set([FILLED, NAMED, RECENT, STALE]);

  let blizzard: FakeHttpServer;
  let prisma: PrismaService;
  let metadata: ItemMetadataService;
  let close: () => Promise<void>;

  /** Item ids the job asked Blizzard about. */
  const lookedUp = () =>
    blizzard.requests.flatMap((r) => {
      const match = ITEM_PATH.exec(r.path);
      return match ? [Number(match[1])] : [];
    });

  function fakeBlizzard({ path, method }: RecordedRequest) {
    if (method === 'POST' && path === '/token') {
      return { status: 200, body: { access_token: 'token', expires_in: 3600 } };
    }
    const item = ITEM_PATH.exec(path);
    if (item) {
      const id = Number(item[1]);
      if (!KNOWN.has(id)) return { status: 404, body: { code: 404 } };
      return {
        status: 200,
        body: {
          id,
          name: `Test Item ${id}`,
          quality: { type: 'RARE', name: 'Rare' },
          item_class: { id: 7, name: 'Trade Goods' },
          item_subclass: { id: 9, name: 'Herb' },
          media: { id: id + 5 },
          level: 1,
          is_stackable: true, // extra fields are ignored
        },
      };
    }
    const media = MEDIA_PATH.exec(path);
    if (media) {
      const mediaId = Number(media[1]);
      return {
        status: 200,
        body: {
          assets: [{ key: 'icon', value: iconUrl(mediaId), file_data_id: 1 }],
        },
      };
    }
    return undefined; // FakeHttpServer answers 500: the test fails loudly
  }

  async function cleanUp() {
    await prisma.item.deleteMany({ where: { id: { in: ALL } } });
  }

  beforeEach(async () => {
    blizzard = new FakeHttpServer();
    blizzard.handle(fakeBlizzard);
    await blizzard.start();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    const config: BlizzardConfig = {
      clientId: 'test-client',
      clientSecret: 'test-secret',
      region: 'eu',
      oauthTokenUrl: `${blizzard.baseUrl}/token`,
      apiBaseUrl: blizzard.baseUrl,
      locale: 'en_GB',
      commoditiesTimeoutMs: 120_000,
      itemTimeoutMs: 10_000,
    };
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          envFilePath: ['.env', '../../.env'],
          validationSchema: envSchema,
          load: [blizzardConfig],
        }),
        ResilienceModule.forRoot(),
        PrismaModule,
        BlizzardModule,
      ],
      providers: [ItemMetadataService],
    })
      .overrideProvider(blizzardConfig.KEY)
      .useValue(config)
      .overrideProvider(BLIZZARD_RESILIENCE_OPTIONS)
      .useValue({ retry: false })
      .compile();
    const app = await moduleRef.init();
    prisma = app.get(PrismaService);
    metadata = app.get(ItemMetadataService);
    close = () => app.close();

    await cleanUp();
    const now = Date.now();
    await prisma.item.createMany({
      data: [
        { id: FILLED },
        { id: UNKNOWN },
        { id: NAMED, name: 'Already Named' },
        { id: RECENT, metadataCheckedAt: new Date(now - 2 * DAY_MS) },
        { id: STALE, metadataCheckedAt: new Date(now - 8 * DAY_MS) },
      ],
    });
  });

  afterEach(async () => {
    await cleanUp();
    await close();
    await blizzard.stop();
    jest.restoreAllMocks();
  });

  it('fills metadata for due items and remembers unknown ones', async () => {
    const before = new Date();

    await metadata.fillMissingMetadata();

    expect(lookedUp()).toEqual(
      expect.arrayContaining([FILLED, UNKNOWN, STALE]),
    );
    expect(lookedUp()).not.toContain(NAMED);
    expect(lookedUp()).not.toContain(RECENT);

    const items = await prisma.item.findMany({
      where: { id: { in: ALL } },
      orderBy: { id: 'asc' },
    });
    const byId = new Map(items.map((item) => [item.id, item]));
    expect(byId.get(FILLED)).toMatchObject({
      name: `Test Item ${FILLED}`,
      quality: 'RARE',
      classId: 7,
      className: 'Trade Goods',
      subclassId: 9,
      subclassName: 'Herb',
      level: 1,
      icon: iconUrl(FILLED + 5),
    });
    expect(
      byId.get(FILLED)?.metadataCheckedAt?.getTime(),
    ).toBeGreaterThanOrEqual(before.getTime());
    expect(byId.get(STALE)?.name).toBe(`Test Item ${STALE}`);
    expect(byId.get(UNKNOWN)).toMatchObject({ name: null, icon: null });
    expect(
      byId.get(UNKNOWN)?.metadataCheckedAt?.getTime(),
    ).toBeGreaterThanOrEqual(before.getTime());
    expect(byId.get(RECENT)?.name).toBeNull();
    expect(byId.get(NAMED)?.metadataCheckedAt).toBeNull();
  });

  it('does not ask again about an unknown item on the next run', async () => {
    await metadata.fillMissingMetadata();
    const firstRun = blizzard.requests.length;

    const result = await metadata.fillMissingMetadata();

    expect(
      blizzard.requests.slice(firstRun).map((r) => r.path),
    ).not.toContainEqual(expect.stringContaining(`/item/${UNKNOWN}?`));
    expect(result.checked).toBe(0);
  });
});
