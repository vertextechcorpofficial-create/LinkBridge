// src/lib/client-ttl-cache.ts
// Lightweight browser memory cache for rarely-changing public filter metadata.

interface ClientCacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryStore = new Map<string, ClientCacheEntry<unknown>>();

export function getClientCache<T>(key: string): T | null {
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setClientCache<T>(key: string, value: T, ttlMs = 5 * 60 * 1000): void {
  if (memoryStore.size >= 50 && !memoryStore.has(key)) {
    const firstKey = memoryStore.keys().next().value;
    if (firstKey !== undefined) memoryStore.delete(firstKey);
  }
  memoryStore.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function clearClientCache(prefix?: string): void {
  if (!prefix) {
    memoryStore.clear();
    return;
  }
  for (const key of Array.from(memoryStore.keys())) {
    if (key.startsWith(prefix)) memoryStore.delete(key);
  }
}
