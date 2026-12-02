import type { ResiliencePreset } from '@nestjs/resilience';
import { BlizzardError } from './blizzard.errors';

/** DI token, so tests can inject a fast backoff. */
export const BLIZZARD_RESILIENCE_OPTIONS = Symbol(
  'BLIZZARD_RESILIENCE_OPTIONS',
);

/** Retry only what can succeed on a second try: 5xx, 408, 429, network errors, timeouts. */
export function isTransientBlizzardError(error: unknown): boolean {
  if (error instanceof BlizzardError) {
    const { status } = error;
    return (
      status !== undefined &&
      (status >= 500 || status === 408 || status === 429)
    );
  }
  // By name, not instanceof: Node's fetch errors come from another realm under Jest.
  const { name, message } = (error ?? {}) as {
    name?: unknown;
    message?: unknown;
  };
  const networkFailure = name === 'TypeError' && message === 'fetch failed';
  const timedOut = name === 'TimeoutError';
  return networkFailure || timedOut;
}

/** Blizzard allows 100/s and 36,000/h; 36,000/h = 10/s, so 10/s respects both. */
export const BLIZZARD_REQUESTS_PER_SECOND = 10;

/**
 * Retry: 3 attempts, ~1s then ~2s with full jitter.
 * Rate limit: one bucket shared by all Blizzard calls (retries included); wait up to 30s for a slot.
 */
export const blizzardResilienceOptions: ResiliencePreset = {
  retry: {
    attempts: 3,
    backoff: { delay: '1s', factor: 2, maxDelay: '10s', jitter: 'full' },
    retryIf: isTransientBlizzardError,
  },
  outboundRateLimit: {
    limit: BLIZZARD_REQUESTS_PER_SECOND,
    interval: '1s',
    maxWait: '30s',
  },
};
