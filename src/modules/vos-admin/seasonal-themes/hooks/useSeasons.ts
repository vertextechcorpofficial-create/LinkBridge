// src/modules/vos-admin/seasonal-themes/hooks/useSeasons.ts
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { MotifKeyOption } from "@/modules/public/site-season/motif-config";
import type {
  AdminSeasonRecord,
  AdminSeasonsListResponse,
  SeasonFormValues,
} from "../types/season.types";

const API_BASE = "/api/vos-admin/seasonal-themes";

export function useSeasons() {
  const router = useRouter();
  const [seasons, setSeasons] = React.useState<AdminSeasonRecord[]>([]);
  const [liveSeasonKey, setLiveSeasonKey] = React.useState<string | null>(null);
  const [liveSource, setLiveSource] = React.useState<"pinned" | "schedule" | null>(null);
  const [previewSeasonKey, setPreviewSeasonKey] = React.useState<string | null>(null);
  const [tableReady, setTableReady] = React.useState(true);
  const [loading, setLoading] = React.useState(true);
  const [busyId, setBusyId] = React.useState<number | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const fetchList = React.useCallback(async () => {
    const res = await fetch(API_BASE, { cache: "no-store" });
    const json = (await res.json().catch(() => null)) as
      | (AdminSeasonsListResponse & { error?: string })
      | null;
    if (!res.ok || !json?.ok) {
      throw new Error(json?.error || "Failed to load seasonal themes.");
    }
    return json;
  }, []);

  React.useEffect(() => {
    let active = true;
    fetchList()
      .then((data) => {
        if (!active) return;
        setSeasons(data.seasons ?? []);
        setLiveSeasonKey(data.liveSeasonKey ?? null);
        setLiveSource(data.liveSource ?? null);
        setPreviewSeasonKey(data.previewSeasonKey ?? null);
        setTableReady(data.tableReady !== false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : "Failed to load seasonal themes.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchList]);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchList();
      setSeasons(data.seasons ?? []);
      setLiveSeasonKey(data.liveSeasonKey ?? null);
      setLiveSource(data.liveSource ?? null);
      setPreviewSeasonKey(data.previewSeasonKey ?? null);
      setTableReady(data.tableReady !== false);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to refresh seasonal themes.");
    } finally {
      setLoading(false);
    }
  }, [fetchList]);

  const createSeason = React.useCallback(
    async (values: SeasonFormValues): Promise<boolean> => {
      setSubmitting(true);
      try {
        const res = await fetch(API_BASE, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          warning?: string;
        } | null;
        if (!res.ok || !json?.ok) {
          toast.error(json?.error || "Could not create seasonal theme.");
          return false;
        }
        toast.success(`Created "${values.season_name}".`);
        if (json.warning) toast.warning(json.warning);
        await refresh();
        router.refresh();
        return true;
      } catch {
        toast.error("Network error while creating seasonal theme.");
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [refresh, router]
  );

  const updateSeason = React.useCallback(
    async (seasonId: number, values: SeasonFormValues): Promise<boolean> => {
      setSubmitting(true);
      setBusyId(seasonId);
      try {
        const res = await fetch(`${API_BASE}/${seasonId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(values),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          warning?: string;
        } | null;
        if (!res.ok || !json?.ok) {
          toast.error(json?.error || "Could not update seasonal theme.");
          return false;
        }
        toast.success(`Updated "${values.season_name}".`);
        if (json.warning) toast.warning(json.warning);
        await refresh();
        router.refresh();
        return true;
      } catch {
        toast.error("Network error while updating seasonal theme.");
        return false;
      } finally {
        setSubmitting(false);
        setBusyId(null);
      }
    },
    [refresh, router]
  );

  const toggleActive = React.useCallback(
    async (season: AdminSeasonRecord): Promise<void> => {
      const nextActive = !season.is_active;
      await updateSeason(season.season_id, {
        season_key: season.season_key,
        season_name: season.season_name,
        palette_key: season.palette_key as SeasonFormValues["palette_key"],
        custom_primary_hex: season.custom_primary_hex,
        custom_via_hex: season.custom_via_hex,
        custom_to_hex: season.custom_to_hex,
        motif_key: (season.motif_key as MotifKeyOption | "none" | null) ?? null,
        motif_config: season.motif_config ?? null,
        start_date: season.start_date,
        end_date: season.end_date,
        recurs_yearly: season.recurs_yearly,
        priority: season.priority,
        is_active: nextActive,
        is_pinned: nextActive ? season.is_pinned : false,
        decor_enabled: season.decor_enabled,
        banner_enabled: season.banner_enabled,
        banner_scope: season.banner_scope,
        banner_badge: season.banner_badge,
        banner_text: season.banner_text,
        banner_cta_label: season.banner_cta_label,
        banner_cta_href: season.banner_cta_href,
        banner_dismissible: season.banner_dismissible,
        banner_show_end_date: season.banner_show_end_date,
        content_version: season.content_version,
      });
    },
    [updateSeason]
  );

  const togglePin = React.useCallback(
    async (season: AdminSeasonRecord): Promise<void> => {
      const nextPin = !season.is_pinned;
      setBusyId(season.season_id);
      try {
        const res = await fetch(`${API_BASE}/${season.season_id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: nextPin ? "pin" : "unpin" }),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          warning?: string;
        } | null;
        if (!res.ok || !json?.ok) {
          toast.error(json?.error || "Could not update manual override.");
          return;
        }
        toast.success(
          nextPin
            ? `Pinned "${season.season_name}" as the live theme.`
            : `Cleared manual override on "${season.season_name}". Returned to schedule.`
        );
        if (json.warning) toast.warning(json.warning);
        await refresh();
        router.refresh();
      } catch {
        toast.error("Network error while updating manual override.");
      } finally {
        setBusyId(null);
      }
    },
    [refresh, router]
  );

  const deleteSeason = React.useCallback(
    async (season: AdminSeasonRecord): Promise<boolean> => {
      setBusyId(season.season_id);
      try {
        const res = await fetch(`${API_BASE}/${season.season_id}`, {
          method: "DELETE",
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          error?: string;
          warning?: string;
        } | null;
        if (!res.ok || !json?.ok) {
          toast.error(json?.error || "Could not delete seasonal theme.");
          return false;
        }
        toast.success(`Deleted "${season.season_name}".`);
        if (json.warning) toast.warning(json.warning);
        await refresh();
        router.refresh();
        return true;
      } catch {
        toast.error("Network error while deleting seasonal theme.");
        return false;
      } finally {
        setBusyId(null);
      }
    },
    [refresh, router]
  );

  const setPreview = React.useCallback(
    async (seasonKey: string | null): Promise<boolean> => {
      try {
        const res = await fetch(`${API_BASE}/preview`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ season_key: seasonKey }),
        });
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          previewSeasonKey?: string | null;
          error?: string;
        } | null;
        if (!res.ok || !json?.ok) {
          toast.error(json?.error || "Could not update theme preview.");
          return false;
        }
        toast.success(
          seasonKey
            ? `Previewing "${seasonKey}" in this browser for 2 hours.`
            : "Cleared theme preview."
        );
        await refresh();
        router.refresh();
        return true;
      } catch {
        toast.error("Network error while updating theme preview.");
        return false;
      }
    },
    [refresh, router]
  );

  return {
    seasons,
    liveSeasonKey,
    liveSource,
    previewSeasonKey,
    tableReady,
    loading,
    busyId,
    submitting,
    refresh,
    createSeason,
    updateSeason,
    toggleActive,
    togglePin,
    setPreview,
    deleteSeason,
  };
}
