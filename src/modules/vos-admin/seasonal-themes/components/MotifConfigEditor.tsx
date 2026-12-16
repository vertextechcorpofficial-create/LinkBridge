// src/modules/vos-admin/seasonal-themes/components/MotifConfigEditor.tsx
"use client";

import * as React from "react";
import { ChevronDown, ChevronUp, ImagePlus, Loader2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  EXTENDED_MOTIF_TEMPLATES,
  LOGO_ACCESSORIES,
  LOGO_ACCESSORY_LABELS,
  MOTIF_TEMPLATE_LABELS,
  PARTICLE_DENSITIES,
  PARTICLE_DENSITY_LABELS,
  PARTICLE_MOTIONS,
  PARTICLE_MOTION_LABELS,
  PARTICLE_SHAPES,
  PARTICLE_SHAPE_LABELS,
  PATTERN_STYLES,
  PATTERN_STYLE_LABELS,
  SIDEBAR_TRIMS,
  SIDEBAR_TRIM_LABELS,
  cloneMotifTemplate,
  formatMotifAssetUrl,
  isMotifTemplateKey,
  parseEmojiList,
  sanitizeEmojiToken,
  type LogoAccessory,
  type MotifConfig,
  type MotifKeyOption,
  type ParticleDensity,
  type ParticleMotion,
  type ParticleShape,
  type PatternStyle,
  type ResolvedMotifConfig,
  type SidebarTrim,
} from "@/modules/public/site-season/motif-config";
import {
  SeasonalBrandTrim,
  SeasonalLogoAccessory,
} from "@/components/seasonal/SeasonalBrandDecor";
import {
  SeasonalChatWallpaper,
  SeasonalSearchAccent,
} from "@/components/seasonal/SeasonalElementAccents";
import { Button } from "@/components/ui/button";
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

const SURFACE_TOGGLES: Array<{
  key: keyof MotifConfig;
  label: string;
}> = [
  { key: "background", label: "Background" },
  { key: "logo", label: "Logo badge" },
  { key: "sidebar", label: "Sidebar trim" },
  { key: "search", label: "Search accent" },
  { key: "messaging", label: "Chat wallpaper" },
  { key: "banner", label: "Banner texture" },
];

export function MotifConfigEditor({
  motifKey,
  motifConfig,
  resolvedPreview,
  previewStyle,
  onChange,
}: {
  motifKey: MotifKeyOption | "none" | null;
  motifConfig: MotifConfig;
  resolvedPreview: ResolvedMotifConfig | null;
  previewStyle: React.CSSProperties;
  onChange: (nextKey: MotifKeyOption | "none" | null, nextConfig: MotifConfig | null) => void;
}) {
  const [expanded, setExpanded] = React.useState(motifKey === "custom");
  const [uploading, setUploading] = React.useState(false);
  const [emojiDraft, setEmojiDraft] = React.useState(() =>
    motifConfig.background.emojis.join(" ")
  );
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const selectValue = motifKey ?? "none";

  const handleTemplateSelect = (val: string) => {
    if (val === "none") {
      setExpanded(false);
      onChange("none", null);
      return;
    }
    if (val === "custom") {
      setExpanded(true);
      onChange("custom", motifConfig);
      return;
    }
    if (isMotifTemplateKey(val)) {
      const cloned = cloneMotifTemplate(val);
      setEmojiDraft(cloned.background.emojis.join(" "));
      onChange(val, cloned);
    }
  };

  const patchConfig = (updater: (prev: MotifConfig) => MotifConfig) => {
    const next = updater(motifConfig);
    const nextKey: MotifKeyOption =
      motifKey && motifKey !== "none" ? motifKey : "custom";
    onChange(nextKey, next);
  };

  const handleStickerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.type !== "image/png" && file.type !== "image/webp") {
      toast.error("Please select a transparent PNG or WebP image.");
      return;
    }
    if (file.size > 512 * 1024) {
      toast.error("Sticker image must be 512 KB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/vos-admin/seasonal-themes/upload", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json().catch(() => null)) as {
        file_id?: string;
        error?: string;
      } | null;
      if (!res.ok || !json?.file_id) {
        toast.error(json?.error || "Failed to upload sticker.");
        return;
      }
      patchConfig((prev) => ({
        ...prev,
        logo: {
          ...prev.logo,
          enabled: true,
          accessory: "upload",
          assetId: json.file_id!,
        },
        search: {
          ...prev.search,
          style: "match_logo",
        },
      }));
      toast.success("Sticker uploaded.");
    } catch {
      toast.error("Network error while uploading sticker.");
    } finally {
      setUploading(false);
    }
  };

  const uploadedUrl = formatMotifAssetUrl(motifConfig.logo.assetId);

  return (
    <div className="grid gap-3 pt-3 border-t">
      {/* Base motif template selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="grid gap-1.5 flex-1">
          <Label htmlFor="motif-template-select" className="text-xs">
            Visual motif template
          </Label>
          <Select value={selectValue} onValueChange={handleTemplateSelect}>
            <SelectTrigger id="motif-template-select">
              <SelectValue placeholder="Choose a motif template" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None — colors &amp; element styling only</SelectItem>
              {EXTENDED_MOTIF_TEMPLATES.map((key) => (
                <SelectItem key={key} value={key}>
                  {MOTIF_TEMPLATE_LABELS[key]}
                </SelectItem>
              ))}
              <SelectItem value="custom">{MOTIF_TEMPLATE_LABELS.custom}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {selectValue !== "none" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExpanded((prev) => !prev)}
            className="gap-1.5 shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Customize elements
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </Button>
        )}
      </div>

      {/* Compact live motif preview */}
      {selectValue !== "none" && resolvedPreview && (
        <div
          style={previewStyle}
          className="relative overflow-hidden rounded-lg border bg-card/80 p-3 grid gap-2.5"
        >
          <SeasonalChatWallpaper config={resolvedPreview} />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            {/* Mini brand + logo accessory + sidebar trim */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border bg-background/90 shadow-2xs overflow-visible">
                <SeasonalLogoAccessory config={resolvedPreview} />
                <span className="text-xs font-extrabold text-primary">LB</span>
              </div>
              <div className="grid gap-0.5 min-w-[116px]">
                <SeasonalBrandTrim config={resolvedPreview} position="top" />
                <span className="text-xs font-bold leading-none text-primary">LinkBridge</span>
                <SeasonalBrandTrim config={resolvedPreview} position="bottom" />
              </div>
            </div>

            {/* Mini search bar preview with corner accent */}
            <div className="relative flex items-center gap-2 rounded-lg border bg-background/90 px-3 py-1.5 text-[11px] text-muted-foreground shadow-2xs">
              <SeasonalSearchAccent config={resolvedPreview} />
              <span>Search jobs...</span>
              <span className="rounded bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                Search
              </span>
            </div>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span>
              Background:{" "}
              <strong className="text-foreground">
                {resolvedPreview.background.enabled
                  ? `${PARTICLE_SHAPE_LABELS[resolvedPreview.background.shape]} (${PARTICLE_MOTION_LABELS[resolvedPreview.background.motion].toLowerCase()})`
                  : "Off"}
              </strong>
            </span>
            <span>
              Pattern:{" "}
              <strong className="text-foreground">
                {resolvedPreview.banner.enabled
                  ? PATTERN_STYLE_LABELS[resolvedPreview.banner.pattern]
                  : "Off"}
              </strong>
            </span>
            {resolvedPreview.background.shape === "emoji" &&
              resolvedPreview.background.emojis.length > 0 && (
                <span>
                  Emojis:{" "}
                  <strong className="text-foreground">
                    {resolvedPreview.background.emojis.join(" ")}
                  </strong>
                </span>
              )}
          </div>
        </div>
      )}

      {/* Collapsible granular element controls */}
      {selectValue !== "none" && expanded && (
        <div className="rounded-lg border bg-muted/20 p-3.5 grid gap-3.5">
          {/* Surface toggles */}
          <div className="grid gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Active visual surfaces
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SURFACE_TOGGLES.map(({ key, label }) => (
                <label
                  key={key}
                  className="flex items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5 text-xs cursor-pointer"
                >
                  <span>{label}</span>
                  <Switch
                    size="sm"
                    checked={motifConfig[key].enabled}
                    onCheckedChange={(checked) =>
                      patchConfig((prev) => ({
                        ...prev,
                        [key]: { ...prev[key], enabled: checked },
                      }))
                    }
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Background particle controls */}
          {motifConfig.background.enabled && (
            <div className="grid gap-2.5 pt-2.5 border-t">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Background particles
                </span>
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <span className="text-muted-foreground">Match season colors</span>
                  <Switch
                    size="sm"
                    checked={motifConfig.background.useSeasonColors}
                    onCheckedChange={(checked) =>
                      patchConfig((prev) => ({
                        ...prev,
                        background: { ...prev.background, useSeasonColors: checked },
                      }))
                    }
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="grid gap-1">
                  <Label htmlFor="motif-bg-shape" className="text-xs">
                    Shape
                  </Label>
                  <Select
                    value={motifConfig.background.shape}
                    onValueChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        background: { ...prev.background, shape: v as ParticleShape },
                      }))
                    }
                  >
                    <SelectTrigger id="motif-bg-shape">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTICLE_SHAPES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {PARTICLE_SHAPE_LABELS[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1">
                  <Label htmlFor="motif-bg-motion" className="text-xs">
                    Motion
                  </Label>
                  <Select
                    value={motifConfig.background.motion}
                    onValueChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        background: { ...prev.background, motion: v as ParticleMotion },
                      }))
                    }
                  >
                    <SelectTrigger id="motif-bg-motion">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTICLE_MOTIONS.map((m) => (
                        <SelectItem key={m} value={m}>
                          {PARTICLE_MOTION_LABELS[m]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1">
                  <Label htmlFor="motif-bg-density" className="text-xs">
                    Density
                  </Label>
                  <Select
                    value={motifConfig.background.density}
                    onValueChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        background: { ...prev.background, density: v as ParticleDensity },
                      }))
                    }
                  >
                    <SelectTrigger id="motif-bg-density">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PARTICLE_DENSITIES.map((d) => (
                        <SelectItem key={d} value={d}>
                          {PARTICLE_DENSITY_LABELS[d]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {motifConfig.background.shape === "emoji" && (
                <div className="grid gap-1">
                  <Label htmlFor="motif-bg-emojis" className="text-xs">
                    Particle emojis (up to 3, separated by spaces)
                  </Label>
                  <Input
                    id="motif-bg-emojis"
                    value={emojiDraft}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setEmojiDraft(raw);
                      patchConfig((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          emojis: parseEmojiList(raw),
                        },
                      }));
                    }}
                    placeholder="e.g. 🏮 ✨ 🧧"
                    maxLength={32}
                  />
                </div>
              )}
            </div>
          )}

          {/* Logo & search sticker controls */}
          {(motifConfig.logo.enabled || motifConfig.search.enabled) && (
            <div className="grid gap-2.5 pt-2.5 border-t">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Logo &amp; search badge
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="grid gap-1">
                  <Label htmlFor="motif-logo-accessory" className="text-xs">
                    Badge icon / sticker
                  </Label>
                  <Select
                    value={motifConfig.logo.accessory}
                    onValueChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        logo: { ...prev.logo, accessory: v as LogoAccessory },
                        search: { ...prev.search, style: "match_logo" },
                      }))
                    }
                  >
                    <SelectTrigger id="motif-logo-accessory">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {LOGO_ACCESSORIES.map((acc) => (
                        <SelectItem key={acc} value={acc}>
                          {LOGO_ACCESSORY_LABELS[acc]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {motifConfig.logo.accessory === "emoji" && (
                  <div className="grid gap-1">
                    <Label htmlFor="motif-logo-emoji" className="text-xs">
                      Badge emoji
                    </Label>
                    <Input
                      id="motif-logo-emoji"
                      value={motifConfig.logo.emoji ?? ""}
                      onChange={(e) =>
                        patchConfig((prev) => ({
                          ...prev,
                          logo: {
                            ...prev.logo,
                            emoji: sanitizeEmojiToken(e.target.value),
                          },
                        }))
                      }
                      placeholder="e.g. 🧧"
                      maxLength={8}
                    />
                  </div>
                )}

                {motifConfig.logo.accessory === "upload" && (
                  <div className="grid gap-1">
                    <Label className="text-xs">Sticker image (PNG / WebP, max 512 KB)</Label>
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/webp"
                        className="hidden"
                        onChange={handleStickerUpload}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="gap-1.5"
                      >
                        {uploading ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ImagePlus className="h-3.5 w-3.5" />
                        )}
                        {uploadedUrl ? "Replace sticker" : "Upload sticker"}
                      </Button>
                      {uploadedUrl && (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={uploadedUrl}
                            alt="Uploaded sticker preview"
                            className="h-8 w-8 rounded border bg-background object-contain p-0.5"
                          />
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Remove uploaded sticker"
                            onClick={() =>
                              patchConfig((prev) => ({
                                ...prev,
                                logo: { ...prev.logo, assetId: null },
                              }))
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Sidebar trim + Banner/Chat patterns */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2.5 border-t">
            <div className="grid gap-1">
              <Label htmlFor="motif-sidebar-trim" className="text-xs">
                Sidebar trim
              </Label>
              <Select
                value={motifConfig.sidebar.trim}
                onValueChange={(v) =>
                  patchConfig((prev) => ({
                    ...prev,
                    sidebar: { ...prev.sidebar, trim: v as SidebarTrim },
                  }))
                }
              >
                <SelectTrigger id="motif-sidebar-trim">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SIDEBAR_TRIMS.map((t) => (
                    <SelectItem key={t} value={t}>
                      {SIDEBAR_TRIM_LABELS[t]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1">
              <Label htmlFor="motif-banner-pattern" className="text-xs">
                Banner texture
              </Label>
              <Select
                value={motifConfig.banner.pattern}
                onValueChange={(v) =>
                  patchConfig((prev) => ({
                    ...prev,
                    banner: { ...prev.banner, pattern: v as PatternStyle },
                  }))
                }
              >
                <SelectTrigger id="motif-banner-pattern">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PATTERN_STYLES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {PATTERN_STYLE_LABELS[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1">
              <Label htmlFor="motif-chat-pattern" className="text-xs">
                Chat wallpaper
              </Label>
              <Select
                value={motifConfig.messaging.pattern}
                onValueChange={(v) =>
                  patchConfig((prev) => ({
                    ...prev,
                    messaging: { ...prev.messaging, pattern: v as PatternStyle },
                  }))
                }
              >
                <SelectTrigger id="motif-chat-pattern">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PATTERN_STYLES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {PATTERN_STYLE_LABELS[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {motifConfig.sidebar.enabled && (
            <label className="flex items-center justify-between gap-2 rounded-md border bg-background px-3 py-2 text-xs cursor-pointer">
              <span>Show gentle ambient particles inside dashboard sidebars</span>
              <Switch
                size="sm"
                checked={motifConfig.sidebar.particles}
                onCheckedChange={(checked) =>
                  patchConfig((prev) => ({
                    ...prev,
                    sidebar: { ...prev.sidebar, particles: checked },
                  }))
                }
              />
            </label>
          )}
        </div>
      )}
    </div>
  );
}
