// Tiny in-memory TTL cache shared by every adapter. There is deliberately no
// database/Redis in Intelmap V1 — this is enough to avoid hammering public
// endpoints on every request within a single server process's lifetime.

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const store = new Map<string, CacheEntry<unknown>>();

export async function cached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<{ value: T; wasCached: boolean }> {
  const hit = store.get(key);
  const now = Date.now();
  if (hit && hit.expiresAt > now) {
    return { value: hit.value as T, wasCached: true };
  }
  try {
    const value = await fetcher();
    store.set(key, { value, expiresAt: now + ttlMs });
    return { value, wasCached: false };
  } catch (err) {
    // Serve stale cache on failure rather than propagating the error, if we have it.
    if (hit) {
      return { value: hit.value as T, wasCached: true };
    }
    throw err;
  }
}

export function getStale<T>(key: string): T | undefined {
  return store.get(key)?.value as T | undefined;
}

export const TTL = {
  EVENTS: 6 * 60 * 1000, // 6 minutes
  INDICATORS: 60 * 60 * 1000, // 1 hour
  MARKET_QUOTE: 10 * 60 * 1000, // 10 minutes (daily-close data, no need to refetch often)
  MARKET_HISTORY: 30 * 60 * 1000,
} as const;
