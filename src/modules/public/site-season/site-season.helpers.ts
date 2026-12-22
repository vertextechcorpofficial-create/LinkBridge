// src/modules/public/site-season/site-season.helpers.ts
// Pure functions only (no I/O, no path aliases) so they can be unit-tested directly.
import { isPaletteKey, isPresetPaletteKey, type PresetPaletteKey } from "./palettes";
import { deriveCustomPalette } from "./custom-palette";
import { resolveMotifConfig } from "./motif-config";
import type { ActiveSeason, ResolveSeasonOptions, SiteSeasonRow } from "./types";

/** Internal paths only. Rejects //evil.com and /\evil.com (open redirect). */
export const SAFE_INTERNAL_HREF = /^\/(?![/\\])/;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function isSafeInternalHref(value: unknown): value is string {
  return typeof value === "string" && SAFE_INTERNAL_HREF.test(value);
}

export interface ManilaDate {
  year: number;
  month: number;
  day: number;
}

/** Today's calendar date in Asia/Manila, so a UTC server does not flip the theme at 8am. */
export function manilaDate(now: Date): ManilaDate {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const pick = (type: string): number => Number(parts.find((p) => p.type === type)?.value);
  return { year: pick("year"), month: pick("month"), day: pick("day") };
}

/** "2000-12-01" or "2000-12-01T00:00:00" -> 1201. Returns NaN when malformed. */
export function monthDayOf(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!match) return Number.NaN;
  return Number(match[2]) * 100 + Number(match[3]);
}

export function formatShortEndDate(dateStr: string, recursYearly: boolean): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr);
  if (!m) return null;
  const mon = MONTHS[Number(m[2]) - 1];
  if (!mon) return null;
  const day = Number(m[3]);
  return recursYearly ? `Ends ${mon} ${day}` : `Ends ${mon} ${day}, ${m[1]}`;
}

function ymdKey(d: ManilaDate): string {
  return `${String(d.year).padStart(4, "0")}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

/** True when `md` falls in [start, end] by month-day. A start after the end wraps the year end. */
function inYearlyWindow(md: number, start: number, end: number): boolean {
  return start <= end ? md >= start && md <= end : md >= start || md <= end;
}

export function isSeasonInWindow(row: SiteSeasonRow, today: ManilaDate): boolean {
  if (row.recurs_yearly) {
    const start = monthDayOf(row.start_date);
    const end = monthDayOf(row.end_date);
    if (Number.isNaN(start) || Number.isNaN(end)) return false;
    return inYearlyWindow(today.month * 100 + today.day, start, end);
  }
  const todayKey = ymdKey(today);
  return row.start_date.slice(0, 10) <= todayKey && todayKey <= row.end_date.slice(0, 10);
}

/**
 * Deterministic order: lowest priority number first, then the latest start (month-day),
 * then the lowest season_id.
 */
export function compareSeasons(a: SiteSeasonRow, b: SiteSeasonRow): number {
  if (a.priority !== b.priority) return a.priority - b.priority;
  const aStart = monthDayOf(a.start_date);
  const bStart = monthDayOf(b.start_date);
  if (aStart !== bStart) return bStart - aStart;
  return a.season_id - b.season_id;
}

export function toActiveSeason(row: SiteSeasonRow): ActiveSeason | null {
  if (!isPaletteKey(row.palette_key)) return null;

  let customCss: string | null = null;
  let motifKey: PresetPaletteKey | null = null;

  if (row.palette_key === "custom") {
    if (!row.custom_primary_hex || !row.custom_via_hex || !row.custom_to_hex) {
      return null;
    }
    const derived = deriveCustomPalette(
      row.custom_primary_hex,
      row.custom_via_hex,
      row.custom_to_hex
    );
    if (!derived) return null;
    customCss = derived.css;
    motifKey = isPresetPaletteKey(row.motif_key) ? row.motif_key : null;
  } else {
    motifKey =
      row.motif_key === "none"
        ? null
        : isPresetPaletteKey(row.motif_key)
        ? row.motif_key
        : row.motif_key
        ? null
        : row.palette_key;
  }

  const motifConfig = resolveMotifConfig(row.palette_key, row.motif_key, row.motif_config);

  const bannerReady =
    row.banner_enabled &&
    !!row.banner_text?.trim() &&
    !!row.banner_cta_label?.trim() &&
    isSafeInternalHref(row.banner_cta_href);

  return {
    seasonKey: row.season_key,
    paletteKey: row.palette_key,
    motifKey,
    motifConfig,
    customCss,
    decorEnabled: row.decor_enabled,
    isPinned: row.is_pinned,
    banner: bannerReady
      ? {
          badge: row.banner_badge?.trim() || null,
          text: row.banner_text!.trim(),
          ctaLabel: row.banner_cta_label!.trim(),
          href: row.banner_cta_href!,
          scope: row.banner_scope === "public" ? "public" : "home",
          dismissible: row.banner_dismissible,
          endDateLabel: row.banner_show_end_date
            ? formatShortEndDate(row.end_date, row.recurs_yearly)
            : null,
          dismissKey: `${row.season_key}:v${row.content_version}`,
        }
      : null,
  };
}

/**
 * Picks the season that is live right now:
 * 1. Dev preview key (season_key) when provided (can match inactive rows if includeInactive).
 * 2. Active pinned manual override (is_active && is_pinned), ignoring its date schedule.
 * 3. First active row whose Manila date window contains today, ordered by compareSeasons.
 * 4. null (Default LinkBridge Blue).
 */
export function resolveActiveSeason(
  rows: readonly SiteSeasonRow[],
  now: Date,
  options: ResolveSeasonOptions = {}
): ActiveSeason | null {
  const usable = rows.filter((r) => !r.deleted_at && toActiveSeason(r) !== null);

  if (options.previewKey) {
    const previewed = usable
      .filter((r) => r.season_key === options.previewKey && (r.is_active || options.includeInactive))
      .sort(compareSeasons)[0];
    if (previewed) {
      const active = toActiveSeason(previewed);
      return active ? { ...active, isPreview: true } : null;
    }
  }

  const pinned = usable
    .filter((r) => r.is_active && r.is_pinned)
    .sort(compareSeasons)[0];
  if (pinned) {
    const active = toActiveSeason(pinned);
    return active ? { ...active, isPreview: false } : null;
  }

  const today = manilaDate(now);
  const live = usable
    .filter((r) => r.is_active && isSeasonInWindow(r, today))
    .sort(compareSeasons)[0];
  if (!live) return null;
  const active = toActiveSeason(live);
  return active ? { ...active, isPreview: false } : null;
}
