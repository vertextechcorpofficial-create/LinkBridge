// src/modules/vos-admin/seasonal-themes/services/season.repo.ts
// Directus I/O only. No business logic.
import { directusSettled, type SettledDirectusResponse } from "@/lib/server/directus";
import {
  SITE_SEASON_TABLE,
  normalizeSeasonRow,
} from "@/modules/public/site-season/site-season.repo";
import type { AdminSeasonRecord } from "../types/season.types";

function toIdOrNull(value: unknown): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function normalizeAdminSeasonRow(
  raw: Record<string, unknown>,
  userNames: Map<number, string>
): AdminSeasonRecord {
  const base = normalizeSeasonRow(raw);
  const updatedById = toIdOrNull(raw.updated_by_user_id);
  const createdById = toIdOrNull(raw.created_by_user_id);

  return {
    ...base,
    created_by_user_id: createdById,
    updated_by_user_id: updatedById,
    updated_by_name: updatedById ? (userNames.get(updatedById) ?? `Admin #${updatedById}`) : null,
  };
}

async function fetchUserDisplayNames(userIds: number[]): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (userIds.length === 0) return map;

  const res = await directusSettled<{ data?: Record<string, unknown>[] }>("/items/vs_user", {
    query: `filter[user_id][_in]=${userIds.join(",")}&fields=user_id,user_fname,user_lname,user_email&limit=200`,
  });
  if (!res.ok || !Array.isArray(res.data?.data)) return map;

  for (const row of res.data.data) {
    const id = toIdOrNull(row.user_id);
    if (!id) continue;
    const full = [row.user_fname, row.user_lname]
      .map((s) => (typeof s === "string" ? s.trim() : ""))
      .filter(Boolean)
      .join(" ");
    map.set(id, full || (typeof row.user_email === "string" ? row.user_email : `Admin #${id}`));
  }
  return map;
}

export async function listAdminSeasonsRepo(): Promise<{
  ok: boolean;
  status: number;
  error: string;
  rows: AdminSeasonRecord[];
}> {
  const res = await directusSettled<{ data?: Record<string, unknown>[] }>(
    `/items/${SITE_SEASON_TABLE}`,
    {
      query: "filter[deleted_at][_null]=true&fields=*&sort=priority,season_id&limit=200",
    }
  );
  if (!res.ok) {
    return { ok: false, status: res.status, error: res.error, rows: [] };
  }

  const rawRows = Array.isArray(res.data?.data) ? res.data.data : [];
  const editorIds = Array.from(
    new Set(
      rawRows
        .map((r) => toIdOrNull(r.updated_by_user_id))
        .filter((id): id is number => id !== null)
    )
  );
  const userNames = await fetchUserDisplayNames(editorIds);

  return {
    ok: true,
    status: res.status,
    error: "",
    rows: rawRows.map((r) => normalizeAdminSeasonRow(r, userNames)),
  };
}

export async function getSeasonByIdRepo(
  seasonId: number
): Promise<SettledDirectusResponse<{ data?: Record<string, unknown> }>> {
  return directusSettled<{ data?: Record<string, unknown> }>(
    `/items/${SITE_SEASON_TABLE}/${seasonId}`,
    { query: "fields=*" }
  );
}

export async function createSeasonRepo(
  body: Record<string, unknown>
): Promise<SettledDirectusResponse<{ data?: Record<string, unknown> }>> {
  return directusSettled<{ data?: Record<string, unknown> }>(`/items/${SITE_SEASON_TABLE}`, {
    method: "POST",
    body,
  });
}

export async function updateSeasonRepo(
  seasonId: number,
  body: Record<string, unknown>
): Promise<SettledDirectusResponse<{ data?: Record<string, unknown> }>> {
  return directusSettled<{ data?: Record<string, unknown> }>(
    `/items/${SITE_SEASON_TABLE}/${seasonId}`,
    { method: "PATCH", body }
  );
}

/** Clears is_pinned on every other non-deleted season so at most one override is active. */
export async function clearOtherPinsRepo(
  exceptSeasonId: number,
  adminId: number,
  now: string
): Promise<void> {
  const res = await directusSettled<{ data?: Record<string, unknown>[] }>(
    `/items/${SITE_SEASON_TABLE}`,
    {
      query: "filter[deleted_at][_null]=true&filter[is_pinned][_eq]=1&fields=season_id,content_version&limit=50",
    }
  );
  if (!res.ok || !Array.isArray(res.data?.data)) return;

  const others = res.data.data
    .map((r) => ({
      season_id: Number(r.season_id),
      content_version: Number(r.content_version ?? 1),
    }))
    .filter((r) => Number.isSafeInteger(r.season_id) && r.season_id > 0 && r.season_id !== exceptSeasonId);

  await Promise.all(
    others.map((r) =>
      updateSeasonRepo(r.season_id, {
        is_pinned: 0,
        content_version: r.content_version + 1,
        updated_by_user_id: adminId,
        updated_at: now,
      })
    )
  );
}
