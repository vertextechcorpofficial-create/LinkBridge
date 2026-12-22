// src/modules/vos-admin/seasonal-themes/components/SeasonFormModal.tsx
"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import { AlertTriangle, CheckCircle2, ExternalLink, Info } from "lucide-react";
import {
  PALETTE_KEYS,
  PALETTE_LABELS,
  PALETTE_SWATCHES,
  isPaletteKey,
  isPresetPaletteKey,
  type PaletteKey,
} from "@/modules/public/site-season/palettes";
import {
  EMPTY_MOTIF_CONFIG,
  cloneMotifTemplate,
  isMotifKeyOption,
  isMotifTemplateKey,
  resolveMotifConfig,
  type MotifConfig,
  type MotifKeyOption,
} from "@/modules/public/site-season/motif-config";
import { deriveCustomPalette } from "@/modules/public/site-season/custom-palette";
import {
  formatShortEndDate,
  isSafeInternalHref,
} from "@/modules/public/site-season/site-season.helpers";
import type { BannerScope } from "@/modules/public/site-season/types";
import { SeasonBannerCard } from "@/components/public/SeasonBanner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { seasonUpsertSchema } from "../types/season.schema";
import type { AdminSeasonRecord, SeasonFormValues } from "../types/season.types";
import { MotifConfigEditor } from "./MotifConfigEditor";
import { PalettePreview } from "./PalettePreview";

const DEFAULT_CUSTOM_PRIMARY = "#0f766e";
const DEFAULT_CUSTOM_VIA = "#06b6d4";
const DEFAULT_CUSTOM_TO = "#6366f1";

function slugifySeasonKey(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function initialState(
  season: AdminSeasonRecord | null,
  duplicateFrom: AdminSeasonRecord | null = null
): SeasonFormValues {
  const source = season ?? duplicateFrom;
  if (source) {
    const isDuplicate = Boolean(!season && duplicateFrom);
    const paletteKey = isPaletteKey(source.palette_key) ? source.palette_key : PALETTE_KEYS[0];
    const motifKey: MotifKeyOption | "none" | null =
      source.motif_key === "none"
        ? "none"
        : isMotifKeyOption(source.motif_key)
        ? source.motif_key
        : isPresetPaletteKey(paletteKey)
        ? paletteKey
        : null;
    const baseKey = isDuplicate
      ? `${source.season_key.slice(0, 58)}-copy`
      : source.season_key;
    return {
      season_key: baseKey,
      season_name: isDuplicate ? `${source.season_name} (Copy)` : source.season_name,
      palette_key: paletteKey,
      custom_primary_hex: source.custom_primary_hex ?? DEFAULT_CUSTOM_PRIMARY,
      custom_via_hex: source.custom_via_hex ?? DEFAULT_CUSTOM_VIA,
      custom_to_hex: source.custom_to_hex ?? DEFAULT_CUSTOM_TO,
      motif_key: motifKey,
      motif_config: source.motif_config ?? null,
      start_date: source.start_date,
      end_date: source.end_date,
      recurs_yearly: source.recurs_yearly,
      priority: source.priority,
      is_active: isDuplicate ? false : source.is_active,
      is_pinned: isDuplicate ? false : source.is_pinned,
      decor_enabled: source.decor_enabled,
      banner_enabled: source.banner_enabled,
      banner_scope: source.banner_scope ?? "home",
      banner_badge: source.banner_badge ?? "",
      banner_text: source.banner_text ?? "",
      banner_cta_label: source.banner_cta_label ?? "",
      banner_cta_href: source.banner_cta_href ?? "",
      banner_dismissible: source.banner_dismissible ?? true,
      banner_show_end_date: source.banner_show_end_date ?? false,
      content_version: isDuplicate ? undefined : source.content_version,
    };
  }
  return {
    season_key: "",
    season_name: "",
    palette_key: PALETTE_KEYS[0],
    custom_primary_hex: DEFAULT_CUSTOM_PRIMARY,
    custom_via_hex: DEFAULT_CUSTOM_VIA,
    custom_to_hex: DEFAULT_CUSTOM_TO,
    motif_key: PALETTE_KEYS[0],
    motif_config: null,
    start_date: "2000-12-01",
    end_date: "2000-12-31",
    recurs_yearly: true,
    priority: 100,
    is_active: true,
    is_pinned: false,
    decor_enabled: true,
    banner_enabled: false,
    banner_scope: "home",
    banner_badge: "",
    banner_text: "",
    banner_cta_label: "",
    banner_cta_href: "/find-jobs",
    banner_dismissible: true,
    banner_show_end_date: false,
  };
}

function ColorPickerField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const pickerSafe = /^#[0-9a-fA-F]{6}$/.test(value) ? value : "#2563eb";
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} color picker`}
          value={pickerSafe}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          className="h-9 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-background p-0.5"
        />
        <Input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value.toLowerCase())}
          placeholder="#0f766e"
          maxLength={7}
          className="font-mono text-xs"
        />
      </div>
    </div>
  );
}

export function SeasonFormModal({
  open,
  season,
  duplicateFrom = null,
  submitting,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  season: AdminSeasonRecord | null;
  duplicateFrom?: AdminSeasonRecord | null;
  submitting: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (values: SeasonFormValues) => Promise<boolean>;
}) {
  const isEditing = Boolean(season);
  const isDuplicating = Boolean(!season && duplicateFrom);
  const { resolvedTheme } = useTheme();
  const [previewMode, setPreviewMode] = React.useState<"light" | "dark">(() =>
    resolvedTheme === "dark" ? "dark" : "light"
  );
  const isPreviewDark = previewMode === "dark";
  const [form, setForm] = React.useState<SeasonFormValues>(() =>
    initialState(season, duplicateFrom)
  );
  const [keyManuallyEdited, setKeyManuallyEdited] = React.useState(
    Boolean(season || duplicateFrom)
  );
  const [fieldError, setFieldError] = React.useState<string | null>(null);

  const isCustom = form.palette_key === "custom";
  const customDerived = React.useMemo(() => {
    if (!isCustom) return null;
    return deriveCustomPalette(
      form.custom_primary_hex ?? "",
      form.custom_via_hex ?? "",
      form.custom_to_hex ?? ""
    );
  }, [isCustom, form.custom_primary_hex, form.custom_via_hex, form.custom_to_hex]);

  const resolvedPreviewMotif = React.useMemo(
    () => resolveMotifConfig(form.palette_key, form.motif_key, form.motif_config),
    [form.palette_key, form.motif_key, form.motif_config]
  );

  const editableMotifConfig = React.useMemo<MotifConfig>(() => {
    if (form.motif_config) return form.motif_config;
    if (resolvedPreviewMotif) {
      return {
        background: {
          ...resolvedPreviewMotif.background,
          emojis: [...resolvedPreviewMotif.background.emojis],
        },
        logo: { ...resolvedPreviewMotif.logo },
        sidebar: { ...resolvedPreviewMotif.sidebar },
        search: { ...resolvedPreviewMotif.search },
        messaging: { ...resolvedPreviewMotif.messaging },
        banner: { ...resolvedPreviewMotif.banner },
      };
    }
    if (isMotifTemplateKey(form.motif_key)) {
      return cloneMotifTemplate(form.motif_key);
    }
    return EMPTY_MOTIF_CONFIG;
  }, [form.motif_config, form.motif_key, resolvedPreviewMotif]);

  const bannerPreviewStyle = React.useMemo<React.CSSProperties>(() => {
    if (isCustom && customDerived) {
      const mode = isPreviewDark ? customDerived.dark : customDerived.light;
      return {
        "--primary": mode.primary,
        "--primary-foreground": mode.primaryForeground,
        "--season-via": mode.via,
        "--season-to": mode.to,
      } as React.CSSProperties;
    }
    if (isPresetPaletteKey(form.palette_key)) {
      const sw = PALETTE_SWATCHES[form.palette_key];
      const unwrap = (hsl: string) => hsl.replace(/^hsl\(|\)$/g, "");
      return {
        "--primary": unwrap(isPreviewDark ? sw.darkPrimary : sw.primary),
        "--primary-foreground": isPreviewDark ? "240 6% 10%" : "0 0% 100%",
        "--season-via": sw.via,
        "--season-to": sw.to,
      } as React.CSSProperties;
    }
    return {};
  }, [isCustom, customDerived, isPreviewDark, form.palette_key]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldError(null);

    const parsed = seasonUpsertSchema.safeParse({
      ...form,
      priority: Number(form.priority),
      custom_primary_hex: isCustom ? form.custom_primary_hex : null,
      custom_via_hex: isCustom ? form.custom_via_hex : null,
      custom_to_hex: isCustom ? form.custom_to_hex : null,
      motif_key: form.motif_key,
      motif_config: form.motif_key === "none" ? null : form.motif_config,
    });

    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message || "Please check the form fields.");
      return;
    }

    const ok = await onSubmit(parsed.data);
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto wrap-anywhere">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? `Edit "${season?.season_name}"`
              : isDuplicating
              ? `Duplicate "${duplicateFrom?.season_name}"`
              : "Add seasonal theme"}
          </DialogTitle>
          <DialogDescription>
            Schedule a preset or custom color theme across LinkBridge, pin it live immediately, and configure an optional announcement banner.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="grid gap-4">
          {fieldError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {fieldError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="season-name">Season name</Label>
              <Input
                id="season-name"
                value={form.season_name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setForm((f) => ({
                    ...f,
                    season_name: nextName,
                    season_key:
                      !isEditing && !keyManuallyEdited
                        ? slugifySeasonKey(nextName)
                        : f.season_key,
                  }));
                }}
                placeholder="e.g. Christmas Season"
                maxLength={120}
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Shown only in the admin dashboard.
              </p>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="season-key">Season key</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="About season key"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Unique slug used for dev preview (?theme=key). Cannot be &quot;default&quot;.
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="season-key"
                value={form.season_key}
                onChange={(e) => {
                  setKeyManuallyEdited(true);
                  setForm((f) => ({ ...f, season_key: e.target.value.toLowerCase() }));
                }}
                placeholder="e.g. christmas"
                maxLength={64}
                required
              />
              <p className="text-[11px] text-muted-foreground">
                Lowercase letters, numbers, hyphens or underscores.
              </p>
            </div>
          </div>

          {/* Palette selector */}
          <div className="grid gap-1.5">
            <Label htmlFor="palette-select">Color palette</Label>
            <Select
              value={form.palette_key}
              onValueChange={(v) => {
                const nextPalette = v as PaletteKey;
                setForm((f) => {
                  const syncedPresetMotif =
                    !f.motif_config &&
                    (f.motif_key === null || f.motif_key === f.palette_key);
                  return {
                    ...f,
                    palette_key: nextPalette,
                    motif_key: syncedPresetMotif
                      ? isPresetPaletteKey(nextPalette)
                        ? nextPalette
                        : null
                      : f.motif_key,
                  };
                });
              }}
            >
              <SelectTrigger id="palette-select">
                <SelectValue placeholder="Choose a palette" />
              </SelectTrigger>
              <SelectContent>
                {PALETTE_KEYS.map((key) => (
                  <SelectItem key={key} value={key}>
                    <PalettePreview
                      paletteKey={key}
                      customColors={
                        key === "custom"
                          ? {
                              primary: form.custom_primary_hex,
                              via: form.custom_via_hex,
                              to: form.custom_to_hex,
                            }
                          : undefined
                      }
                    />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-[11px] text-muted-foreground">
              {isCustom
                ? "Pick any hex colors — light & dark shades are automatically tuned to pass WCAG AA (4.5:1) contrast."
                : `Preset contrast-checked palette (${PALETTE_LABELS[form.palette_key]}).`}
            </p>
          </div>

          {/* Custom color controls */}
          {isCustom && (
            <div className="rounded-lg border bg-muted/20 p-3.5 grid gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ColorPickerField
                  id="custom-primary"
                  label="Primary color"
                  value={form.custom_primary_hex ?? ""}
                  onChange={(v) => setForm((f) => ({ ...f, custom_primary_hex: v }))}
                />
                <ColorPickerField
                  id="custom-via"
                  label="Gradient accent 1"
                  value={form.custom_via_hex ?? ""}
                  onChange={(v) => setForm((f) => ({ ...f, custom_via_hex: v }))}
                />
                <ColorPickerField
                  id="custom-to"
                  label="Gradient accent 2"
                  value={form.custom_to_hex ?? ""}
                  onChange={(v) => setForm((f) => ({ ...f, custom_to_hex: v }))}
                />
              </div>

              {customDerived && (
                <div className="grid gap-2 pt-2 border-t text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 px-2.5 py-0.5 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Light {customDerived.light.minContrast.toFixed(1)}:1 · Dark{" "}
                      {customDerived.dark.minContrast.toFixed(1)}:1 (WCAG AA)
                    </span>

                    <span
                      className="inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: `hsl(${customDerived.light.primary})`,
                        color: `hsl(${customDerived.light.primaryForeground})`,
                      }}
                    >
                      Light button
                    </span>
                    <span
                      className="inline-flex items-center rounded-md px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        backgroundColor: `hsl(${customDerived.dark.primary})`,
                        color: `hsl(${customDerived.dark.primaryForeground})`,
                      }}
                    >
                      Dark button
                    </span>
                  </div>

                  {customDerived.warnings.nearDestructive && (
                    <div className="flex items-start gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>
                        This primary hue is close to red — primary buttons may look similar to Delete/Remove buttons on dashboards. Consider using red for Accent 1/2 instead.
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Dates & priority */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="start-date">Start date</Label>
              <Input
                id="start-date"
                type="date"
                value={form.start_date}
                onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="end-date">End date</Label>
              <Input
                id="end-date"
                type="date"
                value={form.end_date}
                onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                required
              />
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center gap-1.5">
                <Label htmlFor="priority">Priority</Label>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-label="About priority"
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent>
                    Lower number wins when scheduled windows overlap (e.g. 10 beats 40).
                  </TooltipContent>
                </Tooltip>
              </div>
              <Input
                id="priority"
                type="number"
                min={0}
                max={9999}
                value={form.priority}
                onChange={(e) =>
                  setForm((f) => ({ ...f, priority: Number(e.target.value) || 0 }))
                }
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex items-center justify-between gap-2 rounded-lg border p-3">
              <div className="grid gap-0.5">
                <Label htmlFor="recurs-yearly" className="cursor-pointer text-xs">
                  Repeats yearly
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Month &amp; day only.
                </span>
              </div>
              <Switch
                id="recurs-yearly"
                checked={form.recurs_yearly}
                onCheckedChange={(v) => setForm((f) => ({ ...f, recurs_yearly: v }))}
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border p-3">
              <div className="grid gap-0.5">
                <Label htmlFor="is-active" className="cursor-pointer text-xs">
                  Active
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Off = draft / paused.
                </span>
              </div>
              <Switch
                id="is-active"
                checked={form.is_active}
                onCheckedChange={(v) =>
                  setForm((f) => ({ ...f, is_active: v, is_pinned: v ? f.is_pinned : false }))
                }
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-lg border p-3">
              <div className="grid gap-0.5">
                <Label htmlFor="is-pinned" className="cursor-pointer text-xs">
                  Pin live now
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Overrides dates.
                </span>
              </div>
              <Switch
                id="is-pinned"
                checked={form.is_pinned}
                onCheckedChange={(v) =>
                  setForm((f) => ({ ...f, is_pinned: v, is_active: v ? true : f.is_active }))
                }
              />
            </div>
          </div>

          <div className="rounded-lg border p-3.5 grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="grid gap-0.5">
                <div className="flex items-center gap-1.5">
                  <Label htmlFor="decor-enabled" className="cursor-pointer">
                    Visual decorations &amp; motif
                  </Label>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label="About visual decorations"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Info className="h-3.5 w-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>
                      Replaces the public network background with seasonal particles and configures logo stickers, sidebar trim, search accents, chat wallpaper, and banner textures.
                    </TooltipContent>
                  </Tooltip>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Turn off to apply this season&apos;s color palette only.
                </span>
              </div>
              <Switch
                id="decor-enabled"
                checked={form.decor_enabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, decor_enabled: v }))}
              />
            </div>

            {form.decor_enabled && (
              <MotifConfigEditor
                motifKey={form.motif_key}
                motifConfig={editableMotifConfig}
                hasCustomOverrides={Boolean(form.motif_config)}
                resolvedPreview={resolvedPreviewMotif}
                previewStyle={bannerPreviewStyle}
                previewMode={previewMode}
                onPreviewModeChange={setPreviewMode}
                onChange={(nextKey, nextConfig) =>
                  setForm((f) => ({
                    ...f,
                    motif_key: nextKey,
                    motif_config: nextConfig,
                  }))
                }
              />
            )}
          </div>

          {/* Upgraded Announcement Banner */}
          <div className="rounded-lg border p-3.5 grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <div className="grid gap-0.5">
                <Label htmlFor="banner-enabled" className="cursor-pointer">
                  Announcement banner
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Solid primary announcement bar shown on the Homepage or all public pages.
                </span>
              </div>
              <Switch
                id="banner-enabled"
                checked={form.banner_enabled}
                onCheckedChange={(v) => setForm((f) => ({ ...f, banner_enabled: v }))}
              />
            </div>

            {form.banner_enabled && (
              <div className="grid gap-3 pt-2 border-t">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="banner-scope">Placement</Label>
                    <Select
                      value={form.banner_scope}
                      onValueChange={(v) =>
                        setForm((f) => ({ ...f, banner_scope: v as BannerScope }))
                      }
                    >
                      <SelectTrigger id="banner-scope">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="home">Homepage only</SelectItem>
                        <SelectItem value="public">All public pages</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="banner-badge">Badge label (optional)</Label>
                    <Input
                      id="banner-badge"
                      value={form.banner_badge ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, banner_badge: e.target.value }))}
                      placeholder="e.g. Holiday Hiring"
                      maxLength={40}
                    />
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="banner-text">Banner message</Label>
                  <Input
                    id="banner-text"
                    value={form.banner_text ?? ""}
                    onChange={(e) => setForm((f) => ({ ...f, banner_text: e.target.value }))}
                    placeholder="e.g. Holiday hiring is on. Find year-end openings."
                    maxLength={200}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="banner-cta-label">Button label</Label>
                    <Input
                      id="banner-cta-label"
                      value={form.banner_cta_label ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, banner_cta_label: e.target.value }))
                      }
                      placeholder="e.g. Browse jobs"
                      maxLength={60}
                      required
                    />
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="banner-cta-href">Button link</Label>
                    <div className="flex items-center gap-1.5">
                      <Input
                        id="banner-cta-href"
                        value={form.banner_cta_href ?? ""}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, banner_cta_href: e.target.value }))
                        }
                        placeholder="/find-jobs"
                        maxLength={300}
                        required
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        disabled={!isSafeInternalHref(form.banner_cta_href?.trim() ?? "")}
                        aria-label="Test button link"
                        title="Open link in a new tab to verify it"
                        onClick={() => {
                          const target = form.banner_cta_href?.trim() ?? "";
                          if (isSafeInternalHref(target)) {
                            window.open(target, "_blank", "noopener,noreferrer");
                          }
                        }}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Internal path starting with &quot;/&quot;. Verify the link returns real results.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
                    <Label htmlFor="banner-dismissible" className="cursor-pointer text-xs">
                      Allow visitors to dismiss
                    </Label>
                    <Switch
                      id="banner-dismissible"
                      size="sm"
                      checked={form.banner_dismissible}
                      onCheckedChange={(v) => setForm((f) => ({ ...f, banner_dismissible: v }))}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
                    <Label htmlFor="banner-end-date" className="cursor-pointer text-xs">
                      Show end-date chip
                    </Label>
                    <Switch
                      id="banner-end-date"
                      size="sm"
                      checked={form.banner_show_end_date}
                      onCheckedChange={(v) => setForm((f) => ({ ...f, banner_show_end_date: v }))}
                    />
                  </div>
                </div>

                {/* Live banner preview */}
                <div className="grid gap-1.5 pt-2 border-t">
                  <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
                    Live preview
                  </span>
                  <SeasonBannerCard
                    badge={form.banner_badge?.trim() || null}
                    text={form.banner_text?.trim() || "Your announcement message will appear here."}
                    ctaLabel={form.banner_cta_label?.trim() || "Browse jobs"}
                    href={form.banner_cta_href?.trim() || "/find-jobs"}
                    endDateLabel={
                      form.banner_show_end_date
                        ? formatShortEndDate(form.end_date, form.recurs_yearly)
                        : null
                    }
                    dismissible={form.banner_dismissible}
                    pattern={
                      form.decor_enabled && resolvedPreviewMotif?.banner.enabled
                        ? resolvedPreviewMotif.banner.pattern
                        : null
                    }
                    showDecor={Boolean(
                      form.decor_enabled &&
                        (!resolvedPreviewMotif || resolvedPreviewMotif.banner.enabled)
                    )}
                    style={bannerPreviewStyle}
                    preview
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : isEditing ? "Save changes" : "Create season"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
