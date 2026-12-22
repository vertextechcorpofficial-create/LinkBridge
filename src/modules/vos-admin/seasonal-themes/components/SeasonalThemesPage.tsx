// src/modules/vos-admin/seasonal-themes/components/SeasonalThemesPage.tsx
"use client";

import * as React from "react";
import {
  AlertCircle,
  ExternalLink,
  Eye,
  Palette,
  Pin,
  PinOff,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import {
  PALETTE_SWATCHES,
  isPresetPaletteKey,
} from "@/modules/public/site-season/palettes";
import { manilaDate, monthDayOf } from "@/modules/public/site-season/site-season.helpers";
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
import { Input } from "@/components/ui/input";
import { useSeasons } from "../hooks/useSeasons";
import {
  buildOverlapWarnings,
  formatSeasonWindow,
  getSeasonStatus,
} from "../services/season.helpers";
import type {
  AdminSeasonRecord,
  SeasonFormValues,
  SeasonStatus,
} from "../types/season.types";
import { PalettePreview } from "./PalettePreview";
import { SeasonFormModal } from "./SeasonFormModal";
import { SeasonTable } from "./SeasonTable";

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type StatusFilter = "all" | "live" | SeasonStatus;

function mdToDayOfYear(md: number): number {
  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const month = Math.floor(md / 100);
  const day = md % 100;
  let total = 0;
  for (let i = 0; i < Math.min(Math.max(month - 1, 0), 11); i++) {
    total += daysInMonth[i]!;
  }
  return Math.min(365, Math.max(1, total + day));
}

function seasonBarColor(season: AdminSeasonRecord): string {
  if (season.palette_key === "custom" && season.custom_primary_hex) {
    return season.custom_primary_hex;
  }
  if (isPresetPaletteKey(season.palette_key)) {
    return PALETTE_SWATCHES[season.palette_key].primary;
  }
  return "hsl(var(--primary))";
}

function AnnualScheduleStrip({
  seasons,
  onSelect,
}: {
  seasons: AdminSeasonRecord[];
  onSelect: (season: AdminSeasonRecord) => void;
}) {
  const today = React.useMemo(() => manilaDate(new Date()), []);
  const todayPct = ((mdToDayOfYear(today.month * 100 + today.day) - 0.5) / 365) * 100;
  const visible = React.useMemo(
    () =>
      seasons.filter((s) => {
        if (!s.is_active) return false;
        if (s.recurs_yearly) return true;
        const startY = Number(s.start_date.slice(0, 4));
        const endY = Number(s.end_date.slice(0, 4));
        return startY <= today.year && endY >= today.year;
      }),
    [seasons, today.year]
  );

  if (visible.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Annual schedule ({today.year})</CardTitle>
        <CardDescription>
          Visual map of active themes across the calendar year. Click any bar to edit.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <div className="relative overflow-x-auto pb-1">
          <div className="min-w-[600px] space-y-1.5">
            <div className="grid grid-cols-12 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {MONTH_LABELS.map((m) => (
                <div key={m} className="border-l border-border/60 pl-1 first:border-l-0">
                  {m}
                </div>
              ))}
            </div>

            <div className="relative rounded-lg border bg-muted/20 p-2 space-y-1.5">
              {/* Today marker */}
              <div
                aria-hidden="true"
                style={{ left: `${todayPct}%` }}
                className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-primary/80"
                title={`Today (${MONTH_LABELS[today.month - 1]} ${today.day})`}
              />

              {visible.map((season) => {
                const startMd = monthDayOf(season.start_date);
                const endMd = monthDayOf(season.end_date);
                if (Number.isNaN(startMd) || Number.isNaN(endMd)) return null;

                let segments: Array<[number, number]>;
                if (season.recurs_yearly) {
                  const sDay = mdToDayOfYear(startMd);
                  const eDay = mdToDayOfYear(endMd);
                  segments =
                    sDay <= eDay
                      ? [[sDay, eDay]]
                      : [
                          [sDay, 365],
                          [1, eDay],
                        ];
                } else {
                  const startYear = Number(season.start_date.slice(0, 4));
                  const endYear = Number(season.end_date.slice(0, 4));
                  const clampedStart = startYear < today.year ? 1 : mdToDayOfYear(startMd);
                  const clampedEnd = endYear > today.year ? 365 : mdToDayOfYear(endMd);
                  segments = clampedStart <= clampedEnd ? [[clampedStart, clampedEnd]] : [];
                }
                if (segments.length === 0) return null;
                const color = seasonBarColor(season);

                return (
                  <div key={season.season_id} className="relative h-5 w-full">
                    {segments.map(([from, to], idx) => {
                      const left = ((from - 1) / 365) * 100;
                      const width = Math.max(1.2, ((to - from + 1) / 365) * 100);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSelect(season)}
                          style={{
                            left: `${left}%`,
                            width: `${width}%`,
                            backgroundColor: color,
                          }}
                          title={`${season.season_name} · ${formatSeasonWindow(season)} · Priority ${season.priority}`}
                          className="absolute inset-y-0 rounded-md px-1.5 text-left text-[10px] font-semibold text-white truncate shadow-2xs transition-opacity hover:opacity-90 cursor-pointer"
                        >
                          {idx === 0 || width > 12 ? season.season_name : ""}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

const FILTER_OPTIONS: Array<{ key: StatusFilter; label: string }> = [
  { key: "all", label: "All" },
  { key: "live", label: "Live / Pinned" },
  { key: "scheduled", label: "Scheduled" },
  { key: "inactive", label: "Inactive" },
  { key: "expired", label: "Expired" },
];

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
    setPreview,
    deleteSeason,
  } = useSeasons();

  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminSeasonRecord | null>(null);
  const [duplicating, setDuplicating] = React.useState<AdminSeasonRecord | null>(null);
  const [deleting, setDeleting] = React.useState<AdminSeasonRecord | null>(null);
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all");

  const overlaps = React.useMemo(() => buildOverlapWarnings(seasons), [seasons]);
  const liveSeason = React.useMemo(
    () => seasons.find((s) => s.season_key === liveSeasonKey) ?? null,
    [seasons, liveSeasonKey]
  );

  const filteredSeasons = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return seasons.filter((s) => {
      const status = getSeasonStatus(s, liveSeasonKey);
      if (statusFilter === "live") {
        if (status !== "live" && status !== "pinned") return false;
      } else if (statusFilter !== "all" && status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.season_name.toLowerCase().includes(q) ||
        s.season_key.toLowerCase().includes(q) ||
        s.palette_key.toLowerCase().includes(q)
      );
    });
  }, [seasons, liveSeasonKey, query, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setDuplicating(null);
    setFormOpen(true);
  };

  const openEdit = (season: AdminSeasonRecord) => {
    setEditing(season);
    setDuplicating(null);
    setFormOpen(true);
  };

  const openDuplicate = (season: AdminSeasonRecord) => {
    setEditing(null);
    setDuplicating(season);
    setFormOpen(true);
  };

  const handlePreview = (season: AdminSeasonRecord) => {
    if (previewSeasonKey === season.season_key) {
      void setPreview(null);
    } else {
      void setPreview(season.season_key);
    }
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
              Schedule preset or custom themes across LinkBridge, preview drafts privately, or pin any theme live immediately.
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
            <p className="font-semibold">Seasonal themes are not ready yet</p>
            <p className="text-xs sm:text-sm opacity-90">
              Contact your system administrator to complete seasonal themes setup. Until then, LinkBridge uses the default blue theme.
            </p>
          </div>
        </div>
      )}

      {previewSeasonKey && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="h-4 w-4 shrink-0" />
            <span>
              Preview mode is active in this browser:{" "}
              <code className="font-mono font-semibold">{previewSeasonKey}</code>. Only you see this theme (including drafts) until you exit preview.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button asChild variant="outline" size="sm">
              <a href="/" target="_blank" rel="noopener noreferrer" className="gap-1.5">
                View public site
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void setPreview(null)}
            >
              Clear preview
            </Button>
          </div>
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

      {!loading && seasons.length > 0 && (
        <AnnualScheduleStrip seasons={seasons} onSelect={openEdit} />
      )}

      {!loading && seasons.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, key, or palette..."
              className="pl-8"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_OPTIONS.map((opt) => (
              <Button
                key={opt.key}
                type="button"
                variant={statusFilter === opt.key ? "default" : "outline"}
                size="sm"
                onClick={() => setStatusFilter(opt.key)}
                className="h-8 text-xs"
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border bg-card p-8 text-center text-sm text-muted-foreground">
          Loading seasonal themes...
        </div>
      ) : (
        <SeasonTable
          seasons={filteredSeasons}
          liveSeasonKey={liveSeasonKey}
          previewSeasonKey={previewSeasonKey}
          overlaps={overlaps}
          busyId={busyId}
          isFiltered={Boolean(query.trim() || statusFilter !== "all")}
          onClearFilters={() => {
            setQuery("");
            setStatusFilter("all");
          }}
          onEdit={openEdit}
          onDuplicate={openDuplicate}
          onPreview={handlePreview}
          onToggleActive={toggleActive}
          onTogglePin={togglePin}
          onRequestDelete={setDeleting}
        />
      )}

      <SeasonFormModal
        key={
          editing
            ? `edit-${editing.season_id}-v${editing.content_version}`
            : duplicating
            ? `dup-${duplicating.season_id}-${formOpen ? "open" : "closed"}`
            : `create-${formOpen ? "open" : "closed"}`
        }
        open={formOpen}
        season={editing}
        duplicateFrom={duplicating}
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
