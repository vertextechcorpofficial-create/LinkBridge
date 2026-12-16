// src/modules/vos-admin/seasonal-themes/components/SeasonalThemesPage.tsx
"use client";

import * as React from "react";
import { AlertCircle, Eye, Palette, Pin, PinOff, Plus, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSeasons } from "../hooks/useSeasons";
import { buildOverlapWarnings } from "../services/season.helpers";
import type { AdminSeasonRecord, SeasonFormValues } from "../types/season.types";
import { PalettePreview } from "./PalettePreview";
import { SeasonFormModal } from "./SeasonFormModal";
import { SeasonTable } from "./SeasonTable";

export function SeasonalThemesPage() {
  const {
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
    deleteSeason,
  } = useSeasons();

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminSeasonRecord | null>(null);
  const [deleting, setDeleting] = React.useState<AdminSeasonRecord | null>(null);

  const overlaps = React.useMemo(() => buildOverlapWarnings(seasons), [seasons]);
  const liveSeason = React.useMemo(
    () => seasons.find((s) => s.season_key === liveSeasonKey) ?? null,
    [seasons, liveSeasonKey]
  );

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (season: AdminSeasonRecord) => {
    setEditing(season);
    setFormOpen(true);
  };

  const handleSave = async (values: SeasonFormValues): Promise<boolean> => {
    if (editing) return updateSeason(editing.season_id, values);
    return createSeason(values);
  };

  const handleConfirmDelete = async () => {
    if (!deleting) return;
    const ok = await deleteSeason(deleting);
    if (ok) setDeleting(null);
  };

  return (
    <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 space-y-6 wrap-anywhere">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary border border-primary/20 shrink-0">
            <Palette className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Seasonal Themes
            </h1>
            <p className="text-sm text-muted-foreground">
              Schedule preset or custom themes across LinkBridge, or pin any theme live immediately.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={refresh} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={openCreate} disabled={!tableReady}>
            <Plus className="h-4 w-4 mr-1.5" />
            Add season
          </Button>
        </div>
      </div>

      {!tableReady && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-200">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">Database table not ready yet</p>
            <p className="text-xs sm:text-sm opacity-90">
              Run <code className="font-mono">scripts/sql/site-season.sql</code>, expose{" "}
              <code className="font-mono">vs_site_season</code> in Directus Data Model settings, and grant the API token role read, create, and update permissions. Until then, LinkBridge uses the default blue theme.
            </p>
          </div>
        </div>
      )}

      {previewSeasonKey && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="h-4 w-4 shrink-0" />
            <span>
              Dev preview cookie is active in this browser:{" "}
              <code className="font-mono font-semibold">{previewSeasonKey}</code>. Your browser shows that theme even if it is inactive.
            </span>
          </div>
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <a href="/linkbridge/admin/seasonal-themes?theme=default">Clear preview</a>
          </Button>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Currently active theme</CardTitle>
              <CardDescription>
                Changes take effect immediately on this server and within 60 seconds across all instances.
              </CardDescription>
            </div>
            {liveSource === "pinned" && liveSeason && (
              <Button
                variant="outline"
                size="sm"
                disabled={busyId === liveSeason.season_id}
                onClick={() => togglePin(liveSeason)}
              >
                <PinOff className="h-3.5 w-3.5 mr-1.5" />
                Return to schedule
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {liveSeason ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              <span className="font-semibold text-foreground">{liveSeason.season_name}</span>
              {liveSource === "pinned" ? (
                <Badge className="bg-primary/15 text-primary border border-primary/30 gap-1">
                  <Pin className="h-3 w-3" />
                  Manual override
                </Badge>
              ) : (
                <Badge variant="secondary">Automatic schedule</Badge>
              )}
              <PalettePreview
                paletteKey={liveSeason.palette_key}
                customColors={{
                  primary: liveSeason.custom_primary_hex,
                  via: liveSeason.custom_via_hex,
                  to: liveSeason.custom_to_hex,
                }}
              />
              <span className="text-xs text-muted-foreground">
                Visuals: {liveSeason.decor_enabled ? "Decor & background on" : "Colors only"}
              </span>
              <span className="text-xs text-muted-foreground">
                Banner:{" "}
                {liveSeason.banner_enabled
                  ? liveSeason.banner_scope === "public"
                    ? "All public pages"
                    : "Homepage only"
                  : "Off"}
              </span>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Default LinkBridge Blue — no seasonal window is active today and no manual override is pinned.
            </p>
          )}
        </CardContent>
      </Card>

      {loading ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading seasonal themes...
        </div>
      ) : (
        <SeasonTable
          seasons={seasons}
          liveSeasonKey={liveSeasonKey}
          overlaps={overlaps}
          busyId={busyId}
          onEdit={openEdit}
          onToggleActive={toggleActive}
          onTogglePin={togglePin}
          onRequestDelete={setDeleting}
        />
      )}

      <SeasonFormModal
        key={
          editing
            ? `edit-${editing.season_id}-v${editing.content_version}`
            : `create-${formOpen ? "open" : "closed"}`
        }
        open={formOpen}
        season={editing}
        submitting={submitting}
        onOpenChange={setFormOpen}
        onSubmit={handleSave}
      />

      <Dialog open={Boolean(deleting)} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent className="sm:max-w-md wrap-anywhere">
          <DialogHeader>
            <DialogTitle>Delete seasonal theme?</DialogTitle>
            <DialogDescription>
              This removes <strong>{deleting?.season_name}</strong> from active scheduling and records the action in the audit trail. Its key (<code className="font-mono">{deleting?.season_key}</code>) stays reserved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busyId === deleting?.season_id}
              onClick={handleConfirmDelete}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
