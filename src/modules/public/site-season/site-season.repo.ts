// src/modules/public/site-season/site-season.repo.ts
// Directus I/O only. No business logic.
import { directusSettled } from "@/lib/server/directus";
import { parseRawMotifConfig, type MotifConfig } from "./motif-config";
import type { BannerScope, SiteSeasonRow } from "./types";

export const SITE_SEASON_TABLE = "vs_site_season";

const REQUEST_TIMEOUT_MS = 2500;

/** Directus/MySQL returns tinyint flags as 0/1 or booleans depending on the layer. */
function toBool(value: unknown, fallback = false): boolean {
  if (value === undefined || value === null) return fallback;
  return value === true || Number(value) === 1;
}

function toStrOrNull(value: unknown): string | null {
  return value === null || value === undefined || value === "" ? null : String(value);
}

function toBannerScope(value: unknown): BannerScope {
  return value === "public" ? "public" : "home";
}

export function normalizeSeasonRow(raw: Record<string, unknown>): SiteSeasonRow {
  return {
    season_id: Number(raw.season_id),
    season_key: String(raw.season_key ?? ""),
    season_name: String(raw.season_name ?? ""),
    palette_key: String(raw.palette_key ?? ""),
    custom_primary_hex: toStrOrNull(raw.custom_primary_hex),
    custom_via_hex: toStrOrNull(raw.custom_via_hex),
    custom_to_hex: toStrOrNull(raw.custom_to_hex),
    motif_key: toStrOrNull(raw.motif_key),
    motif_config: parseRawMotifConfig(raw.motif_config) as MotifConfig | null,
    start_date: String(raw.start_date ?? "").slice(0, 10),
    end_date: String(raw.end_date ?? "").slice(0, 10),
    recurs_yearly: toBool(raw.recurs_yearly, true),
    priority: Number(raw.priority ?? 100),
    is_active: toBool(raw.is_active, false),
    is_pinned: toBool(raw.is_pinned, false),
    decor_enabled: toBool(raw.decor_enabled, true),
    banner_enabled: toBool(raw.banner_enabled, false),
    banner_scope: toBannerScope(raw.banner_scope),
    banner_badge: toStrOrNull(raw.banner_badge),
    banner_text: toStrOrNull(raw.banner_text),
    banner_cta_label: toStrOrNull(raw.banner_cta_label),
    banner_cta_href: toStrOrNull(raw.banner_cta_href),
    banner_dismissible: toBool(raw.banner_dismissible, true),
    banner_show_end_date: toBool(raw.banner_show_end_date, false),
    content_version: Number(raw.content_version ?? 1),
    created_at: toStrOrNull(raw.created_at),
    updated_at: toStrOrNull(raw.updated_at),
    deleted_at: toStrOrNull(raw.deleted_at),
  };
}

/**
 * All non-deleted seasons (active and inactive). Uses `fields=*` so newly added columns
 * degrade cleanly with defaults before the ALTER TABLE migration is applied.
 */
export async function fetchSiteSeasonRows(): Promise<SiteSeasonRow[]> {
  const res = await directusSettled<{ data?: Record<string, unknown>[] }>(
    `/items/${SITE_SEASON_TABLE}`,
    {
      query: "filter[deleted_at][_null]=true&fields=*&sort=priority,season_id&limit=200",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );
  if (!res.ok) throw new Error(res.error || `Failed to read ${SITE_SEASON_TABLE}`);
  return (res.data?.data ?? []).map(normalizeSeasonRow);
}
