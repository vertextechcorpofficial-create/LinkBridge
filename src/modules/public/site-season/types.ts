// src/modules/public/site-season/types.ts
import type { PaletteKey, PresetPaletteKey } from "./palettes";
import type { MotifConfig, ResolvedMotifConfig } from "./motif-config";

export type BannerScope = "home" | "public";

/** One row of vs_site_season, normalized (booleans are real booleans, dates are YYYY-MM-DD). */
export interface SiteSeasonRow {
  season_id: number;
  season_key: string;
  season_name: string;
  palette_key: string;
  custom_primary_hex: string | null;
  custom_via_hex: string | null;
  custom_to_hex: string | null;
  motif_key: string | null;
  motif_config: MotifConfig | null;
  start_date: string;
  end_date: string;
  recurs_yearly: boolean;
  priority: number;
  is_active: boolean;
  is_pinned: boolean;
  decor_enabled: boolean;
  banner_enabled: boolean;
  banner_scope: BannerScope;
  banner_badge: string | null;
  banner_text: string | null;
  banner_cta_label: string | null;
  banner_cta_href: string | null;
  banner_dismissible: boolean;
  banner_show_end_date: boolean;
  content_version: number;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface SeasonBannerContent {
  badge: string | null;
  text: string;
  ctaLabel: string;
  href: string;
  scope: BannerScope;
  dismissible: boolean;
  endDateLabel: string | null;
  dismissKey: string;
}

/** The season that is live for this request. `null` everywhere means "no season, default blue". */
export interface ActiveSeason {
  seasonKey: string;
  paletteKey: PaletteKey;
  /** Legacy visual motif key (null when custom or non-preset template). */
  motifKey: PresetPaletteKey | null;
  /** Resolved per-surface motif configuration (null when colors-only). */
  motifConfig: ResolvedMotifConfig | null;
  /** Sanitized CSS block injected when paletteKey === "custom". */
  customCss: string | null;
  decorEnabled: boolean;
  isPinned: boolean;
  isPreview?: boolean;
  banner: SeasonBannerContent | null;
}

export interface ResolveSeasonOptions {
  /** season_key from the dev preview cookie. Ignored unless it matches a row. */
  previewKey?: string | null;
  /** Dev preview may select inactive rows. Never true in production. */
  includeInactive?: boolean;
}
