import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  ResilienceEvents,
  type ResiliencePolicy,
  type ResiliencePreset,
  ResilienceService,
} from '@nestjs/resilience';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { z } from 'zod';
import { blizzardConfig, type BlizzardConfig } from '../config/blizzard.config';
import { BlizzardAuthService } from './blizzard-auth.service';
import { BlizzardApiError } from './blizzard.errors';
import { BLIZZARD_RESILIENCE_OPTIONS } from './blizzard.resilience';

/** The commodities payload is tens of MB; allow time for the whole download. */
const COMMODITIES_TIMEOUT_MS = 120_000;
/** Item and media responses are a few KB. */
const ITEM_TIMEOUT_MS = 10_000;
const POLICY_NAME = 'blizzard';
/** v1 is EU-only; en_GB makes Blizzard return names as plain strings, not all locales. */
const LOCALE = 'en_GB';

/** The fields we use from GET /data/wow/item/{id} (extra fields are ignored). */
const itemSchema = z.object({
  id: z.number().int().positive(),
  name: z.string().min(1),
  quality: z.object({ type: z.string().min(1) }),
  item_class: z.object({ id: z.number().int().nonnegative() }),
  item_subclass: z.object({ id: z.number().int().nonnegative() }),
  media: z.object({ id: z.number().int().positive() }),
});

/** GET /data/wow/media/item/{id}: a list of assets, one of them the icon. */
const itemMediaSchema = z.object({
  assets: z.array(z.object({ key: z.string(), value: z.url() })).default([]),
});

export interface ItemDetails {
  id: number;
  name: string;
  /** Blizzard's quality type, e.g. COMMON, RARE, EPIC. */
  quality: string;
  classId: number;
  subclassId: number;
  /** Id for fetchItemIcon (usually, but not always, the item id). */
  mediaId: number;
}

export type CommoditiesResult =
  /** Nothing changed since `ifModifiedSince`: skip this run. */
  | { status: 'not-modified' }
  /**
   * A new snapshot. `body` is the raw JSON as a Node stream: parse it
   * incrementally, never buffer it whole. The caller must consume or destroy it.
   */
  | { status: 'ok'; lastModified: Date; body: Readable };

@Injectable()
export class BlizzardClient {
  private readonly logger = new Logger(BlizzardClient.name);
  private readonly policy: ResiliencePolicy;

  constructor(
    @Inject(blizzardConfig.KEY) private readonly config: BlizzardConfig,
    private readonly auth: BlizzardAuthService,
    resilience: ResilienceService,
    resilienceEvents: ResilienceEvents,
    @Inject(BLIZZARD_RESILIENCE_OPTIONS) resilienceOptions: ResiliencePreset,
  ) {
    // Create the policy once: it holds state (and would hold a breaker's, if we add one).
    this.policy = resilience.create(resilienceOptions, POLICY_NAME);

    resilienceEvents.events$.subscribe((event) => {
      if (event.type === 'retry' && event.policy === POLICY_NAME) {
        const reason =
          event.error instanceof Error
            ? event.error.message
            : String(event.error);
        this.logger.warn(
          `${event.source ?? POLICY_NAME}: attempt ${event.attempt} failed (${reason}), retrying in ${event.delayMs}ms`,
        );
      }
    });
  }

  /**
   * Region-wide commodity auctions (one call covers the whole region).
   * Transient failures (5xx, 408, 429, network errors, timeouts) are retried with backoff.
   */
  fetchCommodities(ifModifiedSince?: Date): Promise<CommoditiesResult> {
    return this.policy.execute(
      ({ signal }) => this.fetchCommoditiesOnce(signal, ifModifiedSince),
      { source: 'BlizzardClient.fetchCommodities' },
    );
  }

  /** An item's name, quality and class/subclass, or null if Blizzard doesn't know the id (404). */
  fetchItem(itemId: number): Promise<ItemDetails | null> {
    return this.policy.execute(
      async ({ signal }) => {
        const data = await this.getStaticJson(
          `/data/wow/item/${itemId}`,
          itemSchema,
          signal,
        );
        return (
          data && {
            id: data.id,
            name: data.name,
            quality: data.quality.type,
            classId: data.item_class.id,
            subclassId: data.item_subclass.id,
            mediaId: data.media.id,
          }
        );
      },
      { source: 'BlizzardClient.fetchItem' },
    );
  }

  /** The icon URL (on Blizzard's render CDN) for a media id, or null if there is none. */
  fetchItemIcon(mediaId: number): Promise<string | null> {
    return this.policy.execute(
      async ({ signal }) => {
        const data = await this.getStaticJson(
          `/data/wow/media/item/${mediaId}`,
          itemMediaSchema,
          signal,
        );
        return (
          data?.assets.find((asset) => asset.key === 'icon')?.value ?? null
        );
      },
      { source: 'BlizzardClient.fetchItemIcon' },
    );
  }

  private async fetchCommoditiesOnce(
    signal: AbortSignal,
    ifModifiedSince?: Date,
  ): Promise<CommoditiesResult> {
    const url = new URL(
      '/data/wow/auctions/commodities',
      this.config.apiBaseUrl,
    );
    url.searchParams.set('namespace', `dynamic-${this.config.region}`);

    const response = await this.request(
      url,
      signal,
      COMMODITIES_TIMEOUT_MS,
      ifModifiedSince,
    );
    if (response.status === 304) {
      return { status: 'not-modified' };
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new BlizzardApiError(
        `Blizzard commodities request failed: HTTP ${response.status}`,
        response.status,
      );
    }

    // Last-Modified identifies the snapshot; without it we can't stay idempotent.
    const lastModified = new Date(response.headers.get('last-modified') ?? '');
    if (Number.isNaN(lastModified.getTime()) || !response.body) {
      await response.body?.cancel();
      throw new BlizzardApiError(
        'Blizzard commodities response is missing a valid Last-Modified header or body',
      );
    }

    return {
      status: 'ok',
      lastModified,
      body: Readable.fromWeb(response.body as WebReadableStream<Uint8Array>),
    };
  }

  /**
   * GET a static (game data) resource and validate it. 404 → null, because
   * "this item doesn't exist" is an answer, not a failure.
   */
  private async getStaticJson<T>(
    path: string,
    schema: z.ZodType<T>,
    signal: AbortSignal,
  ): Promise<T | null> {
    const url = new URL(path, this.config.apiBaseUrl);
    url.searchParams.set('namespace', `static-${this.config.region}`);
    url.searchParams.set('locale', LOCALE);

    const response = await this.request(url, signal, ITEM_TIMEOUT_MS);
    if (response.status === 404) {
      await response.body?.cancel();
      return null;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new BlizzardApiError(
        `Blizzard request ${path} failed: HTTP ${response.status}`,
        response.status,
      );
    }
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) {
      // Not transient (no status): retrying would get the same body.
      throw new BlizzardApiError(
        `Blizzard response for ${path} has an unexpected shape`,
      );
    }
    return parsed.data;
  }

  /** One GET with the bearer token; on 401 (token revoked or expired early), a fresh token and one more try. */
  private async request(
    url: URL,
    signal: AbortSignal,
    timeoutMs: number,
    ifModifiedSince?: Date,
  ): Promise<Response> {
    let response = await this.get(url, signal, timeoutMs, ifModifiedSince);
    if (response.status === 401) {
      await response.body?.cancel();
      this.auth.invalidate();
      response = await this.get(url, signal, timeoutMs, ifModifiedSince);
    }
    return response;
  }

  private async get(
    url: URL,
    signal: AbortSignal,
    timeoutMs: number,
    ifModifiedSince?: Date,
  ): Promise<Response> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${await this.auth.getAccessToken()}`,
      Accept: 'application/json',
    };
    if (ifModifiedSince) {
      headers['If-Modified-Since'] = ifModifiedSince.toUTCString(); // HTTP-date format
    }
    return fetch(url, {
      headers,
      // Abort on our own timeout, or when the policy cancels the execution.
      signal: AbortSignal.any([signal, AbortSignal.timeout(timeoutMs)]),
    });
  }
}
