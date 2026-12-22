// src/modules/public/site-season/site-season.service.ts
import { cache } from "react";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { TtlLruCache } from "@/lib/server/ttl-lru-cache";
import { fetchSiteSeasonRows } from "./site-season.repo";
import { resolveActiveSeason } from "./site-season.helpers";
import { SEASON_PREVIEW_COOKIE, isSafeSeasonKey } from "./season-preview";
import { verifyAdminPreviewCookie } from "./season-preview-server";
import type { ActiveSeason, SiteSeasonRow } from "./types";

// The root layout runs on every request, so the ROWS are cached for a short time.
// Stored on globalThis so API route bundles and RootLayout RSC share one cache instance
// (admin invalidation clears RootLayout's view immediately).
const ROWS_TTL_MS = 60_000;
const FAILURE_TTL_MS = 10_000;
const ROWS_KEY = "rows";

const globalForSeason = globalThis as typeof globalThis & {
  __lbSiteSeasonRowsCache?: TtlLruCache<SiteSeasonRow[]>;
};

const rowsCache =
  globalForSeason.__lbSiteSeasonRowsCache ??
  (globalForSeason.__lbSiteSeasonRowsCache = new TtlLruCache<SiteSeasonRow[]>({
    maxEntries: 2,
    defaultTtlMs: ROWS_TTL_MS,
  }));

/** Called after every admin write so the change shows up on this server immediately. */
export function invalidateSiteSeasonCache(): void {
  rowsCache.clear();
}

async function getCachedRows(): Promise<SiteSeasonRow[]> {
  try {
    return await rowsCache.getOrLoad(ROWS_KEY, fetchSiteSeasonRows);
  } catch (err) {
    unstable_rethrow(err);
    // Missing table or Directus down must never break the site: fall back to "no season"
    // and retry shortly instead of hammering Directus on every request.
    console.error("[site-season] Could not load seasons, using default theme:", err);
    rowsCache.set(ROWS_KEY, [], FAILURE_TTL_MS);
    return [];
  }
}

/**
 * Returns the active preview season key from either:
 * - A signed admin preview cookie (`v1.<key>.<exp>.<sig>`), valid in production and dev.
 * - A raw dev preview cookie (`?theme=<key>`), strictly non-production only.
 */
export async function getActivePreviewSeasonKey(): Promise<string | null> {
  const raw = (await cookies()).get(SEASON_PREVIEW_COOKIE)?.value;
  if (!raw) return null;
  if (raw.startsWith("v1.")) {
    return verifyAdminPreviewCookie(raw);
  }
  if (process.env.NODE_ENV === "production") return null;
  return isSafeSeasonKey(raw) ? raw : null;
}

/** Kept for compatibility with callers importing the original helper name. */
export const getDevPreviewSeasonKey = getActivePreviewSeasonKey;

/**
 * The season live for the current request, or null for the default theme.
 * De-duplicated per request so the layout and the homepage share one resolution.
 */
export const getActiveSeason = cache(async (): Promise<ActiveSeason | null> => {
  const rows = await getCachedRows();
  if (rows.length === 0) return null;

  const previewKey = await getActivePreviewSeasonKey();

  return resolveActiveSeason(rows, new Date(), {
    previewKey,
    includeInactive: Boolean(previewKey),
  });
});
