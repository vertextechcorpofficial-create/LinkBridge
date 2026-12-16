// src/modules/vos-admin/seasonal-themes/components/SeasonTable.tsx
"use client";

import * as React from "react";
import { AlertTriangle, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  PARTICLE_SHAPE_LABELS,
  isMotifKeyOption,
  resolveMotifConfig,
} from "@/modules/public/site-season/motif-config";
import {
  formatSeasonWindow,
  getSeasonStatus,
} from "../services/season.helpers";
import type {
  AdminSeasonRecord,
  SeasonOverlapWarning,
  SeasonStatus,
} from "../types/season.types";
import { PalettePreview } from "./PalettePreview";

function formatUpdatedAt(raw: string | null): string {
  if (!raw) return "—";
  const d = new Date(raw.includes("T") ? raw : raw.replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return raw;
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}

function StatusBadge({ status }: { status: SeasonStatus }) {
  if (status === "pinned") {
    return (
      <Badge className="bg-primary/15 text-primary border border-primary/30 gap-1">
        <Pin className="h-3 w-3" />
        Pinned live
      </Badge>
    );
  }
  if (status === "live") {
    return (
      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
        Live now
      </Badge>
    );
  }
  if (status === "scheduled") {
    return (
      <Badge variant="secondary" className="border border-border">
        Scheduled
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-muted-foreground">
      Inactive
    </Badge>
  );
}

export function SeasonTable({
  seasons,
  liveSeasonKey,
  overlaps,
  busyId,
  onEdit,
  onToggleActive,
  onTogglePin,
  onRequestDelete,
}: {
  seasons: AdminSeasonRecord[];
  liveSeasonKey: string | null;
  overlaps: Map<number, SeasonOverlapWarning[]>;
  busyId: number | null;
  onEdit: (season: AdminSeasonRecord) => void;
  onToggleActive: (season: AdminSeasonRecord) => void;
  onTogglePin: (season: AdminSeasonRecord) => void;
  onRequestDelete: (season: AdminSeasonRecord) => void;
}) {
  if (seasons.length === 0) {
    return (
      <div className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
        No seasonal themes configured yet. Create a season to schedule holiday or event colors.
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-card overflow-x-auto wrap-anywhere">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Palette</TableHead>
            <TableHead>Dates (Manila)</TableHead>
            <TableHead className="w-20">
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="cursor-help underline decoration-dotted underline-offset-4">
                    Priority
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  Lower number wins when two active date windows overlap.
                </TooltipContent>
              </Tooltip>
            </TableHead>
            <TableHead>Announcement banner</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Updated</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {seasons.map((season) => {
            const status = getSeasonStatus(season, liveSeasonKey);
            const rowOverlaps = overlaps.get(season.season_id) ?? [];
            const isBusy = busyId === season.season_id;

            return (
              <TableRow key={season.season_id}>
                <TableCell className="align-top">
                  <div className="font-semibold text-foreground">{season.season_name}</div>
                  <div className="text-xs text-muted-foreground font-mono">
                    {season.season_key}
                  </div>
                  {rowOverlaps.length > 0 && (
                    <div className="mt-1.5 space-y-1">
                      {rowOverlaps.map((ov) => (
                        <div
                          key={ov.otherSeasonId}
                          className="inline-flex items-start gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-[11px] text-amber-800 dark:text-amber-300 border border-amber-500/20"
                        >
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>
                            Overlaps with <strong>{ov.otherSeasonName}</strong> —{" "}
                            <strong>{ov.winnerName}</strong> wins.
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </TableCell>

                <TableCell className="align-top">
                  <div className="space-y-1">
                    <PalettePreview
                      paletteKey={season.palette_key}
                      compact
                      customColors={{
                        primary: season.custom_primary_hex,
                        via: season.custom_via_hex,
                        to: season.custom_to_hex,
                      }}
                    />
                    <div className="text-[11px] text-muted-foreground">
                      {(() => {
                        if (!season.decor_enabled) return "Colors only";
                        const resolved = resolveMotifConfig(
                          season.palette_key,
                          season.motif_key,
                          season.motif_config
                        );
                        if (!resolved) return "Colors + element styling";
                        const shapeLabel = resolved.background.enabled
                          ? PARTICLE_SHAPE_LABELS[resolved.background.shape]
                          : "No particles";
                        if (season.motif_key === "custom" || season.motif_config) {
                          return `Custom motif · ${shapeLabel}`;
                        }
                        if (isMotifKeyOption(season.motif_key)) {
                          return `Motif: ${season.motif_key} · ${shapeLabel}`;
                        }
                        return `Colors + decor (${shapeLabel})`;
                      })()}
                    </div>
                  </div>
                </TableCell>

                <TableCell className="align-top text-xs sm:text-sm whitespace-nowrap">
                  {formatSeasonWindow(season)}
                </TableCell>

                <TableCell className="align-top font-mono text-xs sm:text-sm">
                  {season.priority}
                </TableCell>

                <TableCell className="align-top max-w-xs">
                  {season.banner_enabled && season.banner_text ? (
                    <div className="space-y-0.5 text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px] py-0">
                          {season.banner_scope === "public" ? "All public pages" : "Homepage"}
                        </Badge>
                        {season.banner_badge && (
                          <span className="text-[11px] font-semibold text-primary">
                            {season.banner_badge}
                          </span>
                        )}
                      </div>
                      <div className="font-medium text-foreground line-clamp-2">
                        {season.banner_text}
                      </div>
                      <div className="text-muted-foreground truncate">
                        {season.banner_cta_label} →{" "}
                        <span className="font-mono">{season.banner_cta_href}</span>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">Off</span>
                  )}
                </TableCell>

                <TableCell className="align-top">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={status} />
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="inline-flex">
                          <Switch
                            size="sm"
                            checked={season.is_active}
                            disabled={isBusy}
                            onCheckedChange={() => onToggleActive(season)}
                            aria-label={`Toggle ${season.season_name} active state`}
                          />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {season.is_active ? "Disable this season" : "Enable this season"}
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </TableCell>

                <TableCell className="align-top text-xs text-muted-foreground whitespace-nowrap">
                  <div className="text-foreground/90">
                    {season.updated_by_name ?? "Seed / System"}
                  </div>
                  <div>{formatUpdatedAt(season.updated_at)}</div>
                </TableCell>

                <TableCell className="align-top text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant={season.is_pinned ? "secondary" : "ghost"}
                          size="icon"
                          disabled={isBusy}
                          onClick={() => onTogglePin(season)}
                          className={season.is_pinned ? "text-primary" : undefined}
                          aria-label={
                            season.is_pinned
                              ? `Unpin ${season.season_name}`
                              : `Pin ${season.season_name} live now`
                          }
                        >
                          {season.is_pinned ? (
                            <PinOff className="h-4 w-4" />
                          ) : (
                            <Pin className="h-4 w-4" />
                          )}
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>
                        {season.is_pinned
                          ? "Clear live override (return to schedule)"
                          : "Pin live now (override date schedule)"}
                      </TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isBusy}
                          onClick={() => onEdit(season)}
                          aria-label={`Edit ${season.season_name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Edit season</TooltipContent>
                    </Tooltip>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          disabled={isBusy}
                          onClick={() => onRequestDelete(season)}
                          className="text-destructive hover:text-destructive"
                          aria-label={`Delete ${season.season_name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Delete season</TooltipContent>
                    </Tooltip>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
