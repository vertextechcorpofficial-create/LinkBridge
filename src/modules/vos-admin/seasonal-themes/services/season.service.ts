// src/modules/vos-admin/seasonal-themes/services/season.service.ts
import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";
import { createAuditRecordStrictRepo } from "@/modules/vos-admin/audit-trail";
import { resolveActiveSeason } from "@/modules/public/site-season/site-season.helpers";
import { SITE_SEASON_TABLE } from "@/modules/public/site-season/site-season.repo";
import {
  getDevPreviewSeasonKey,
  invalidateSiteSeasonCache,
} from "@/modules/public/site-season/site-season.service";
import type { SeasonUpsertInput } from "../types/season.schema";
import type { AdminSeasonsListResponse } from "../types/season.types";
import {
  extractRequestMeta,
  getPHDateTimeString,
  isTableMissingError,
} from "./season.helpers";
import {
  clearOtherPinsRepo,
  createSeasonRepo,
  getSeasonByIdRepo,
  listAdminSeasonsRepo,
  updateSeasonRepo,
} from "./season.repo";

export interface ServiceResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
  warning?: string;
}

function flushSeasonCaches(): void {
  invalidateSiteSeasonCache();
  try {
    revalidatePath("/", "layout");
  } catch {
    /* revalidatePath may throw outside request context in unit tests */
  }
}

async function recordSeasonalAudit(params: {
  req: NextRequest;
  adminId: number;
  action: "CREATE" | "UPDATE" | "DELETE";
  resourceId: string;
  reason: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
}): Promise<string | null> {
  const { ipAddress, userAgent } = extractRequestMeta(params.req);
  try {
    await createAuditRecordStrictRepo({
      event_category: "ADMIN",
      event_type: "SEASONAL_THEME_CHANGE",
      action: params.action,
      status: "SUCCESS",
      actor_type: "ADMIN",
      actor_user_id: params.adminId,
      organization_type: "PLATFORM",
      resource_type: SITE_SEASON_TABLE,
      resource_id: params.resourceId,
      reason: params.reason,
      old_values: params.oldValues ?? null,
      new_values: params.newValues ?? null,
      ip_address: ipAddress,
      user_agent: userAgent,
    });
    return null;
  } catch (err) {
    console.error("[seasonal-themes audit] Failed to record audit log:", err);
    return "Season was saved, but the audit trail entry could not be recorded.";
  } finally {
    flushSeasonCaches();
  }
}

export async function listAdminSeasonsService(): Promise<AdminSeasonsListResponse> {
  const [res, previewSeasonKey] = await Promise.all([
    listAdminSeasonsRepo(),
    getDevPreviewSeasonKey().catch(() => null),
  ]);
  if (!res.ok) {
    return {
      ok: true,
      tableReady: !isTableMissingError(res.status, res.error),
      liveSeasonKey: null,
      liveSource: null,
      previewSeasonKey,
      seasons: [],
    };
  }

  const live = resolveActiveSeason(res.rows, new Date());
  return {
    ok: true,
    tableReady: true,
    liveSeasonKey: live?.seasonKey ?? null,
    liveSource: live ? (live.isPinned ? "pinned" : "schedule") : null,
    previewSeasonKey,
    seasons: res.rows,
  };
}

function buildPersistFields(input: SeasonUpsertInput) {
  const isCustom = input.palette_key === "custom";
  const effectivePinned = input.is_active && input.is_pinned;

  return {
    season_key: input.season_key,
    season_name: input.season_name,
    palette_key: input.palette_key,
    custom_primary_hex: isCustom ? input.custom_primary_hex : null,
    custom_via_hex: isCustom ? input.custom_via_hex : null,
    custom_to_hex: isCustom ? input.custom_to_hex : null,
    motif_key: input.motif_key ?? null,
    motif_config: input.motif_config ?? null,
    start_date: input.start_date,
    end_date: input.end_date,
    recurs_yearly: input.recurs_yearly ? 1 : 0,
    priority: input.priority,
    is_active: input.is_active ? 1 : 0,
    is_pinned: effectivePinned ? 1 : 0,
    decor_enabled: input.decor_enabled ? 1 : 0,
    banner_enabled: input.banner_enabled ? 1 : 0,
    banner_scope: input.banner_scope,
    banner_badge: input.banner_badge,
    banner_text: input.banner_text,
    banner_cta_label: input.banner_cta_label,
    banner_cta_href: input.banner_cta_href,
    banner_dismissible: input.banner_dismissible ? 1 : 0,
    banner_show_end_date: input.banner_show_end_date ? 1 : 0,
  };
}

export async function createSeasonService(
  input: SeasonUpsertInput,
  adminId: number,
  req: NextRequest
): Promise<ServiceResult> {
  const now = getPHDateTimeString();
  const fields = buildPersistFields(input);
  const payload = {
    ...fields,
    content_version: 1,
    created_by_user_id: adminId,
    updated_by_user_id: adminId,
    created_at: now,
    updated_at: now,
  };

  const created = await createSeasonRepo(payload);
  if (!created.ok) {
    if (isTableMissingError(created.status, created.error)) {
      return {
        ok: false,
        status: 503,
        error:
          "Table vs_site_season is not available yet. Run scripts/sql/site-season.sql and expose the collection in Directus first.",
      };
    }
    const lower = created.error.toLowerCase();
    if (lower.includes("unique") || lower.includes("duplicate")) {
      return {
        ok: false,
        status: 409,
        error: `Season key "${input.season_key}" is already in use (keys remain reserved after deletion).`,
      };
    }
    return {
      ok: false,
      status: created.status || 502,
      error: created.error || "Failed to create seasonal theme.",
    };
  }

  const newSeasonId = Number(created.data?.data?.season_id) || 0;
  if (fields.is_pinned === 1 && newSeasonId > 0) {
    await clearOtherPinsRepo(newSeasonId, adminId, now);
  }

  const warning = await recordSeasonalAudit({
    req,
    adminId,
    action: "CREATE",
    resourceId: String(newSeasonId || "new"),
    reason: `Created seasonal theme "${input.season_name}" (${input.season_key}, palette ${input.palette_key})`,
    newValues: fields,
  });

  return {
    ok: true,
    status: 201,
    data: created.data?.data ?? payload,
    ...(warning ? { warning } : {}),
  };
}

export async function updateSeasonService(
  seasonId: number,
  input: SeasonUpsertInput,
  adminId: number,
  req: NextRequest
): Promise<ServiceResult> {
  const existing = await getSeasonByIdRepo(seasonId);
  if (!existing.ok || !existing.data?.data || existing.data.data.deleted_at) {
    return { ok: false, status: 404, error: "Seasonal theme not found." };
  }

  const oldRow = existing.data.data;
  const currentVersion = Number(oldRow.content_version ?? 1);
  if (input.content_version !== undefined && input.content_version !== currentVersion) {
    return {
      ok: false,
      status: 409,
      error: "This season was modified by another administrator. Refresh and try again.",
    };
  }

  const now = getPHDateTimeString();
  const fields = buildPersistFields(input);
  const updatePayload = {
    ...fields,
    content_version: currentVersion + 1,
    updated_by_user_id: adminId,
    updated_at: now,
  };

  const patched = await updateSeasonRepo(seasonId, updatePayload);
  if (!patched.ok) {
    const lower = patched.error.toLowerCase();
    if (lower.includes("unique") || lower.includes("duplicate")) {
      return {
        ok: false,
        status: 409,
        error: `Season key "${input.season_key}" is already in use.`,
      };
    }
    return {
      ok: false,
      status: patched.status || 502,
      error: patched.error || "Failed to update seasonal theme.",
    };
  }

  if (fields.is_pinned === 1) {
    await clearOtherPinsRepo(seasonId, adminId, now);
  }

  const warning = await recordSeasonalAudit({
    req,
    adminId,
    action: "UPDATE",
    resourceId: String(seasonId),
    reason: `Updated seasonal theme #${seasonId} "${input.season_name}" (${input.season_key})`,
    oldValues: {
      season_key: oldRow.season_key,
      season_name: oldRow.season_name,
      palette_key: oldRow.palette_key,
      is_active: oldRow.is_active,
      is_pinned: oldRow.is_pinned,
      decor_enabled: oldRow.decor_enabled,
      banner_enabled: oldRow.banner_enabled,
    },
    newValues: updatePayload,
  });

  return {
    ok: true,
    status: 200,
    data: patched.data?.data ?? { ...updatePayload, season_id: seasonId },
    ...(warning ? { warning } : {}),
  };
}

/** One-click manual override: pins a season live (activating it and unpinning others) or unpins it. */
export async function pinSeasonService(
  seasonId: number,
  pin: boolean,
  adminId: number,
  req: NextRequest
): Promise<ServiceResult> {
  const existing = await getSeasonByIdRepo(seasonId);
  if (!existing.ok || !existing.data?.data || existing.data.data.deleted_at) {
    return { ok: false, status: 404, error: "Seasonal theme not found." };
  }

  const oldRow = existing.data.data;
  const now = getPHDateTimeString();
  const patchBody: Record<string, unknown> = {
    is_pinned: pin ? 1 : 0,
    ...(pin ? { is_active: 1 } : {}),
    content_version: Number(oldRow.content_version ?? 1) + 1,
    updated_by_user_id: adminId,
    updated_at: now,
  };

  const patched = await updateSeasonRepo(seasonId, patchBody);
  if (!patched.ok) {
    return {
      ok: false,
      status: patched.status || 502,
      error: patched.error || `Failed to ${pin ? "pin" : "unpin"} seasonal theme.`,
    };
  }

  if (pin) {
    await clearOtherPinsRepo(seasonId, adminId, now);
  }

  const name = String(oldRow.season_name || oldRow.season_key);
  const warning = await recordSeasonalAudit({
    req,
    adminId,
    action: "UPDATE",
    resourceId: String(seasonId),
    reason: pin
      ? `Pinned seasonal theme #${seasonId} "${name}" as manual live override`
      : `Cleared manual live override on seasonal theme #${seasonId} "${name}"`,
    oldValues: { is_pinned: oldRow.is_pinned, is_active: oldRow.is_active },
    newValues: patchBody,
  });

  return {
    ok: true,
    status: 200,
    data: patched.data?.data ?? { ...patchBody, season_id: seasonId },
    ...(warning ? { warning } : {}),
  };
}

export async function deleteSeasonService(
  seasonId: number,
  adminId: number,
  req: NextRequest
): Promise<ServiceResult> {
  const existing = await getSeasonByIdRepo(seasonId);
  if (!existing.ok || !existing.data?.data || existing.data.data.deleted_at) {
    return { ok: false, status: 404, error: "Seasonal theme not found." };
  }

  const oldRow = existing.data.data;
  const now = getPHDateTimeString();
  const removed = await updateSeasonRepo(seasonId, {
    deleted_at: now,
    deleted_by_user_id: adminId,
    is_active: 0,
    is_pinned: 0,
    updated_by_user_id: adminId,
    updated_at: now,
    content_version: Number(oldRow.content_version ?? 1) + 1,
  });

  if (!removed.ok) {
    return {
      ok: false,
      status: removed.status || 502,
      error: removed.error || "Failed to delete seasonal theme.",
    };
  }

  const warning = await recordSeasonalAudit({
    req,
    adminId,
    action: "DELETE",
    resourceId: String(seasonId),
    reason: `Deleted seasonal theme #${seasonId} "${String(oldRow.season_name || oldRow.season_key)}"`,
    oldValues: {
      season_key: oldRow.season_key,
      season_name: oldRow.season_name,
      palette_key: oldRow.palette_key,
    },
  });

  return {
    ok: true,
    status: 200,
    ...(warning ? { warning } : {}),
  };
}
