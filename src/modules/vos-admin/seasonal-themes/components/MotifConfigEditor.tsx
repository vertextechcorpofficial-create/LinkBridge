// src/modules/vos-admin/seasonal-themes/components/MotifConfigEditor.tsx
"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Moon,
  Sparkles,
  Sun,
  Trash2,
} from "lucide-react";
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
  SEARCH_ACCENT_LABELS,
  SEARCH_ACCENT_STYLES,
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
  type SearchAccentStyle,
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

function MiniParticlePreview({
  config,
  previewMode,
  primaryHsl,
  viaColor,
  toColor,
}: {
  config: ResolvedMotifConfig;
  previewMode: "light" | "dark";
  primaryHsl?: string;
  viaColor?: string;
  toColor?: string;
}) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const bg = config.background;
  const active = bg.enabled && bg.shape !== "none";
  const emojiKey = bg.emojis.join("|");

  React.useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDark = previewMode === "dark";

    const parent = canvas.parentElement;
    let w = parent.clientWidth || 360;
    let h = parent.clientHeight || 88;
    const resize = () => {
      w = parent.clientWidth || 360;
      h = parent.clientHeight || 88;
      canvas.width = Math.floor(w);
      canvas.height = Math.floor(h);
    };
    resize();

    const seasonCols = [
      primaryHsl ? `hsl(${primaryHsl})` : isDark ? "#60A5FA" : "#2563EB",
      viaColor || (isDark ? "#FACC15" : "#D97706"),
      toColor || (isDark ? "#F472B6" : "#DB2777"),
    ];
    const presetCols: Record<ParticleShape, string[]> = {
      none: seasonCols,
      snow: isDark ? ["#F0FDF4", "#FDE047", "#FCA5A5"] : ["#167846", "#CA8A04", "#DC2626"],
      confetti: isDark ? ["#FACC15", "#60A5FA", "#FDE047"] : ["#CA8A04", "#1D4ED8", "#D97706"],
      sparks: isDark ? ["#F59E0B", "#FB923C", "#FCD34D"] : ["#B45309", "#EA580C", "#D97706"],
      stars: isDark ? ["#FACC15", "#60A5FA", "#F87171"] : ["#CA8A04", "#1D4ED8", "#DC2626"],
      wisps: isDark ? ["#FB923C", "#A855F7", "#C084FC"] : ["#EA580C", "#7E22CE", "#581C87"],
      hearts: isDark ? ["#FB7185", "#F472B6", "#FDE047"] : ["#E11D48", "#EC4899", "#F43F5E"],
      petals: isDark ? ["#F9A8D4", "#FDE047", "#86EFAC"] : ["#EC4899", "#F59E0B", "#10B981"],
      lanterns: isDark ? ["#F87171", "#FACC15", "#FB923C"] : ["#DC2626", "#D97706", "#EA580C"],
      bubbles: isDark ? ["#38BDF8", "#818CF8", "#34D399"] : ["#0284C7", "#6366F1", "#10B981"],
      emoji: seasonCols,
    };
    const palette = bg.useSeasonColors ? seasonCols : presetCols[bg.shape] ?? seasonCols;
    const emojis = emojiKey ? emojiKey.split("|") : ["✨", "🎉", "⭐"];
    const count = bg.density === "subtle" ? 6 : bg.density === "lively" ? 14 : 10;

    const particles = Array.from({ length: count }, (_, i) => ({
      x: ((i + 0.5) / count) * w + (Math.random() - 0.5) * 18,
      y: Math.random() * h,
      r: bg.shape === "emoji" ? 11 : 3.5 + Math.random() * 3.5,
      vx:
        bg.motion === "drift"
          ? (i % 2 === 0 ? 1 : -1) * (0.28 + Math.random() * 0.25)
          : (Math.random() - 0.5) * 0.18,
      vy:
        bg.motion === "rise"
          ? -(0.22 + Math.random() * 0.25)
          : bg.motion === "drift"
          ? (Math.random() - 0.5) * 0.16
          : 0.22 + Math.random() * 0.25,
      rot: Math.random() * Math.PI * 2,
      phase: i * 0.7,
      color: palette[i % palette.length]!,
      emoji: emojis[i % emojis.length]!,
    }));

    let raf = 0;
    let t = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      if (lastDraw !== 0 && now - lastDraw < 33) {
        if (!reduceMotion) raf = window.requestAnimationFrame(draw);
        return;
      }
      const dt = lastDraw === 0 ? 1 : Math.min((now - lastDraw) / 16.67, 2.5);
      lastDraw = now;
      t += 0.02 * dt;
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        if (!reduceMotion) {
          p.x += (p.vx + Math.sin(t + p.phase) * 0.14) * dt;
          p.y += p.vy * dt;
          p.rot += 0.01 * dt;
          if (p.x < -14) p.x = w + 14;
          if (p.x > w + 14) p.x = -14;
          if (p.y < -14) p.y = h + 14;
          if (p.y > h + 14) p.y = -14;
        }
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = isDark ? 0.55 : 0.42;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;

        if (bg.shape === "emoji") {
          ctx.font = '12px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(p.emoji, 0, 0);
        } else if (bg.shape === "snow") {
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * p.r, Math.sin(a) * p.r);
          }
          ctx.stroke();
        } else if (bg.shape === "confetti") {
          ctx.rotate(p.rot);
          ctx.fillRect(-p.r * 0.6, -p.r * 0.3, p.r * 1.2, p.r * 0.6);
        } else if (bg.shape === "stars") {
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const rad = k % 2 === 0 ? p.r : p.r * 0.45;
            const a = (k * Math.PI) / 5 - Math.PI / 2;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
        } else if (bg.shape === "hearts") {
          const r = p.r * 0.9;
          ctx.beginPath();
          ctx.moveTo(0, r * 0.7);
          ctx.bezierCurveTo(-r * 1.1, r * 0.05, -r * 0.9, -r * 0.85, 0, -r * 0.25);
          ctx.bezierCurveTo(r * 0.9, -r * 0.85, r * 1.1, r * 0.05, 0, r * 0.7);
          ctx.closePath();
          ctx.fill();
        } else if (bg.shape === "petals") {
          ctx.rotate(p.rot);
          ctx.beginPath();
          ctx.moveTo(0, -p.r);
          ctx.quadraticCurveTo(p.r * 0.85, 0, 0, p.r);
          ctx.quadraticCurveTo(-p.r * 0.85, 0, 0, -p.r);
          ctx.closePath();
          ctx.fill();
        } else if (bg.shape === "lanterns") {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.r * 0.65, p.r * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, p.r * 0.85);
          ctx.lineTo(0, p.r * 1.3);
          ctx.stroke();
        } else if (bg.shape === "bubbles") {
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(0, 0, p.r, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      if (!reduceMotion) raf = window.requestAnimationFrame(draw);
    };

    draw(performance.now());
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [active, bg.shape, bg.motion, bg.density, bg.useSeasonColors, emojiKey, previewMode, primaryHsl, viaColor, toColor]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}

export function MotifConfigEditor({
  motifKey,
  motifConfig,
  hasCustomOverrides = false,
  resolvedPreview,
  previewStyle,
  previewMode,
  onPreviewModeChange,
  onChange,
}: {
  motifKey: MotifKeyOption | "none" | null;
  motifConfig: MotifConfig;
  hasCustomOverrides?: boolean;
  resolvedPreview: ResolvedMotifConfig | null;
  previewStyle: React.CSSProperties;
  previewMode: "light" | "dark";
  onPreviewModeChange: (next: "light" | "dark") => void;
  onChange: (nextKey: MotifKeyOption | "none" | null, nextConfig: MotifConfig | null) => void;
}) {
  const [expanded, setExpanded] = React.useState(motifKey === "custom");
  const [uploading, setUploading] = React.useState(false);

  const canonicalEmojis = motifConfig.background.emojis.join(" ");
  const [emojiDraftState, setEmojiDraftState] = React.useState(() => ({
    source: canonicalEmojis,
    text: canonicalEmojis,
  }));
  const emojiDraft =
    emojiDraftState.source === canonicalEmojis ? emojiDraftState.text : canonicalEmojis;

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
      const nextCanonical = cloned.background.emojis.join(" ");
      setEmojiDraftState({ source: nextCanonical, text: nextCanonical });
      onChange(val, null);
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
          style: prev.search.style === "match_logo" ? "match_logo" : prev.search.style,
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
  const styleVars = previewStyle as Record<string, string | undefined>;
  const previewSurfaceClass =
    previewMode === "dark"
      ? "bg-[#0B1120] text-[#F8FAFC] border-[#1E293B]"
      : "bg-[#FFFFFF] text-[#0F172A] border-[#E2E8F0]";
  const previewPillClass =
    previewMode === "dark"
      ? "bg-[#0F172A]/90 border-[#334155] text-[#CBD5E1]"
      : "bg-[#FFFFFF]/90 border-[#CBD5E1] text-[#475569]";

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

      {/* Compact live motif preview with Light/Dark toggle & mini particle canvas */}
      {selectValue !== "none" && resolvedPreview && (
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Interactive motif preview
            </span>
            <div className="inline-flex rounded-md border bg-muted/40 p-0.5">
              <button
                type="button"
                onClick={() => onPreviewModeChange("light")}
                aria-label="Preview in light mode"
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  previewMode === "light"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Sun className="h-3 w-3" />
                Light
              </button>
              <button
                type="button"
                onClick={() => onPreviewModeChange("dark")}
                aria-label="Preview in dark mode"
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  previewMode === "dark"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Moon className="h-3 w-3" />
                Dark
              </button>
            </div>
          </div>

          <div
            style={previewStyle}
            className={`relative overflow-hidden rounded-lg border p-3.5 grid gap-2.5 transition-colors ${previewSurfaceClass}`}
          >
            <SeasonalChatWallpaper config={resolvedPreview} />
            <MiniParticlePreview
              config={resolvedPreview}
              previewMode={previewMode}
              primaryHsl={styleVars["--primary"]}
              viaColor={styleVars["--season-via"]}
              toColor={styleVars["--season-to"]}
            />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              {/* Mini brand + logo accessory + sidebar trim */}
              <div className="flex items-center gap-2.5">
                <div
                  className={`relative flex h-8 w-8 items-center justify-center rounded-lg border shadow-2xs overflow-visible ${previewPillClass}`}
                >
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
              <div
                className={`relative flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[11px] shadow-2xs ${previewPillClass}`}
              >
                <SeasonalSearchAccent config={resolvedPreview} />
                <span>Search jobs...</span>
                <span className="rounded bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
                  Search
                </span>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] opacity-80">
              <span>
                Background:{" "}
                <strong className="font-semibold opacity-100">
                  {resolvedPreview.background.enabled
                    ? `${PARTICLE_SHAPE_LABELS[resolvedPreview.background.shape]} (${PARTICLE_MOTION_LABELS[resolvedPreview.background.motion].toLowerCase()})`
                    : "Off"}
                </strong>
              </span>
              <span>
                Pattern:{" "}
                <strong className="font-semibold opacity-100">
                  {resolvedPreview.banner.enabled
                    ? PATTERN_STYLE_LABELS[resolvedPreview.banner.pattern]
                    : "Off"}
                </strong>
              </span>
              {resolvedPreview.background.shape === "emoji" &&
                resolvedPreview.background.emojis.length > 0 && (
                  <span>
                    Emojis:{" "}
                    <strong className="font-semibold opacity-100">
                      {resolvedPreview.background.emojis.join(" ")}
                    </strong>
                  </span>
                )}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible granular element controls */}
      {selectValue !== "none" && expanded && (
        <div className="rounded-lg border bg-muted/20 p-3.5 grid gap-3.5">
          {/* Surface toggles */}
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Active visual surfaces
              </span>
              {isMotifTemplateKey(motifKey) && hasCustomOverrides && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    const cloned = cloneMotifTemplate(motifKey);
                    const nextCanonical = cloned.background.emojis.join(" ");
                    setEmojiDraftState({ source: nextCanonical, text: nextCanonical });
                    onChange(motifKey, null);
                  }}
                  className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                >
                  Reset to template
                </Button>
              )}
            </div>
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
                      const parsed = parseEmojiList(raw);
                      setEmojiDraftState({ source: parsed.join(" "), text: raw });
                      patchConfig((prev) => ({
                        ...prev,
                        background: {
                          ...prev.background,
                          emojis: parsed,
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
                    Logo badge / sticker
                  </Label>
                  <Select
                    value={motifConfig.logo.accessory}
                    onValueChange={(v) =>
                      patchConfig((prev) => ({
                        ...prev,
                        logo: { ...prev.logo, accessory: v as LogoAccessory },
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

                {motifConfig.search.enabled && (
                  <div className="grid gap-1">
                    <Label htmlFor="motif-search-style" className="text-xs">
                      Search bar accent
                    </Label>
                    <Select
                      value={motifConfig.search.style}
                      onValueChange={(v) =>
                        patchConfig((prev) => ({
                          ...prev,
                          search: { ...prev.search, style: v as SearchAccentStyle },
                        }))
                      }
                    >
                      <SelectTrigger id="motif-search-style">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {SEARCH_ACCENT_STYLES.map((st) => (
                          <SelectItem key={st} value={st}>
                            {SEARCH_ACCENT_LABELS[st]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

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
                    <Label className="text-xs">Sticker image (PNG / WebP, max 512 KB, 512x512 px)</Label>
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
