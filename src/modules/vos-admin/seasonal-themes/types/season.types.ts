// src/modules/vos-admin/seasonal-themes/types/season.types.ts
import type { PaletteKey } from "@/modules/public/site-season/palettes";
import type { MotifConfig, MotifKeyOption } from "@/modules/public/site-season/motif-config";
import type { BannerScope } from "@/modules/public/site-season/types";

export type SeasonStatus = "pinned" | "live" | "scheduled" | "expired" | "inactive";

export interface AdminSeasonRecord {
  season_id: number;
  season_key: string;
  season_name: string;
  palette_key: PaletteKey | string;
  custom_primary_hex: string | null;
  custom_via_hex: string | null;
  custom_to_hex: string | null;
  motif_key: MotifKeyOption | "none" | string | null;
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
  created_by_user_id: number | null;
  updated_by_user_id: number | null;
  updated_by_name: string | null;
  created_at: string | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export interface SeasonFormValues {
  season_key: string;
  season_name: string;
  palette_key: PaletteKey;
  custom_primary_hex: string | null;
  custom_via_hex: string | null;
  custom_to_hex: string | null;
  motif_key: MotifKeyOption | "none" | null;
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
  content_version?: number;
}

export interface SeasonOverlapWarning {
  otherSeasonId: number;
  otherSeasonName: string;
  winnerSeasonId: number;
  winnerName: string;
}

export interface AdminSeasonsListResponse {
  ok: boolean;
  tableReady: boolean;
  liveSeasonKey: string | null;
  liveSource: "pinned" | "schedule" | null;
  previewSeasonKey: string | null;
  seasons: AdminSeasonRecord[];
}
