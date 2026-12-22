// src/components/seasonal/SeasonalBackground.tsx
"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import type { PresetPaletteKey } from "@/modules/public/site-season/palettes";
import {
  resolveMotifConfig,
  type ParticleDensity,
  type ParticleMotion,
  type ParticleShape,
  type ResolvedMotifConfig,
} from "@/modules/public/site-season/motif-config";

const TAU = Math.PI * 2;

/** Light & dark CSS atmospheric backdrops for classic preset motifs. */
const BACKDROP_CLASS: Record<PresetPaletteKey, string> = {
  christmas:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(22,163,74,0.12),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(220,38,38,0.09),transparent_60%),linear-gradient(180deg,#F7FCF9_0%,#EDF7F2_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(22,163,74,0.22),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(234,179,8,0.14),transparent_60%),linear-gradient(180deg,#04110B_0%,#071A12_100%)]",
  graduation:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(37,99,235,0.11),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(234,179,8,0.12),transparent_60%),linear-gradient(180deg,#FAFBFF_0%,#F2F4FC_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(59,130,246,0.22),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(234,179,8,0.16),transparent_60%),linear-gradient(180deg,#060B1A_0%,#0B132B_100%)]",
  labor:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(217,119,6,0.12),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(234,88,12,0.09),transparent_60%),linear-gradient(180deg,#FFFDF8_0%,#FDF6EC_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(245,158,11,0.2),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(234,88,12,0.14),transparent_60%),linear-gradient(180deg,#120D07_0%,#1C130A_100%)]",
  independence:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(37,99,235,0.12),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(220,38,38,0.09),transparent_60%),radial-gradient(700px_420px_at_50%_0%,rgba(234,179,8,0.12),transparent_60%),linear-gradient(180deg,#FAFCFF_0%,#F2F6FD_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(37,99,235,0.24),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(220,38,38,0.16),transparent_60%),radial-gradient(700px_420px_at_50%_0%,rgba(234,179,8,0.14),transparent_60%),linear-gradient(180deg,#070B18_0%,#0B1226_100%)]",
  halloween:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(147,51,234,0.12),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(249,115,22,0.1),transparent_60%),linear-gradient(180deg,#FDFBFF_0%,#F5EFFB_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(147,51,234,0.26),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(249,115,22,0.16),transparent_60%),linear-gradient(180deg,#0B0714_0%,#140B24_100%)]",
  valentines:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(190,24,93,0.11),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(244,63,94,0.10),transparent_60%),linear-gradient(180deg,#FFF8FB_0%,#FCEEF5_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(219,39,119,0.24),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(244,63,94,0.16),transparent_60%),linear-gradient(180deg,#140610_0%,#210A19_100%)]",
  lunar:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(217,119,6,0.12),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(220,38,38,0.10),transparent_60%),linear-gradient(180deg,#FFFBF2_0%,#FCF0E3_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(245,158,11,0.22),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(220,38,38,0.16),transparent_60%),linear-gradient(180deg,#140A06_0%,#211008_100%)]",
  newyear:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(109,40,217,0.12),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(14,165,233,0.10),transparent_60%),radial-gradient(700px_420px_at_50%_0%,rgba(234,179,8,0.11),transparent_60%),linear-gradient(180deg,#F9F8FF_0%,#F1F0FE_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(124,58,237,0.25),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(56,189,248,0.16),transparent_60%),radial-gradient(700px_420px_at_50%_0%,rgba(250,204,21,0.13),transparent_60%),linear-gradient(180deg,#08061A_0%,#0F0B29_100%)]",
  summer:
    "bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(8,145,178,0.11),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(245,158,11,0.11),transparent_60%),linear-gradient(180deg,#F6FCFD_0%,#EDF7F9_100%)] dark:bg-[radial-gradient(1100px_650px_at_85%_-10%,rgba(6,182,212,0.20),transparent_60%),radial-gradient(900px_550px_at_10%_105%,rgba(251,146,60,0.14),transparent_60%),linear-gradient(180deg,#041014_0%,#071A21_100%)]",
};

const DYNAMIC_BACKDROP_STYLE: React.CSSProperties = {
  backgroundImage:
    "radial-gradient(1100px 650px at 85% -10%, hsl(var(--primary) / 0.14), transparent 60%), radial-gradient(900px 550px at 10% 105%, color-mix(in oklab, var(--season-via, hsl(var(--primary))) 16%, transparent), transparent 60%), radial-gradient(700px 440px at 50% 0%, color-mix(in oklab, var(--season-to, hsl(var(--primary))) 12%, transparent), transparent 60%)",
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  phase: number;
  kind: number;
  color: string;
  alpha: number;
  emoji?: string;
}

function drawSnowflake(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    ctx.moveTo(0, 0);
    ctx.lineTo(x, y);
    const bx = x * 0.62;
    const by = y * 0.62;
    const br = r * 0.28;
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a + 0.6) * br, by + Math.sin(a + 0.6) * br);
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.6) * br, by + Math.sin(a - 0.6) * br);
  }
  ctx.stroke();
}

function drawStar(ctx: CanvasRenderingContext2D, r: number, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (i * Math.PI) / points - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

function drawMortarboard(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.6);
  ctx.lineTo(r, 0);
  ctx.lineTo(0, r * 0.55);
  ctx.lineTo(-r, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-r * 0.45, r * 0.2, r * 0.9, r * 0.35);
}

function drawGear(ctx: CanvasRenderingContext2D, r: number) {
  const teeth = 8;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const rad = i % 2 === 0 ? r : r * 0.78;
    const a = (i * Math.PI) / teeth;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.35, 0, TAU);
  ctx.stroke();
}

function drawBat(ctx: CanvasRenderingContext2D, r: number, flap: number) {
  const wingY = Math.sin(flap) * r * 0.32;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.15);
  ctx.quadraticCurveTo(r * 0.55, -r * 0.65 + wingY, r, -r * 0.1 + wingY);
  ctx.quadraticCurveTo(r * 0.55, r * 0.25, 0, r * 0.32);
  ctx.quadraticCurveTo(-r * 0.55, r * 0.25, -r, -r * 0.1 + wingY);
  ctx.quadraticCurveTo(-r * 0.55, -r * 0.65 + wingY, 0, -r * 0.15);
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.72);
  ctx.bezierCurveTo(-r * 1.15, r * 0.05, -r * 0.95, -r * 0.85, 0, -r * 0.28);
  ctx.bezierCurveTo(r * 0.95, -r * 0.85, r * 1.15, r * 0.05, 0, r * 0.72);
  ctx.closePath();
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.85, -r * 0.15, 0, r);
  ctx.quadraticCurveTo(-r * 0.85, -r * 0.15, 0, -r);
  ctx.closePath();
  ctx.fill();
}

function drawLantern(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 0.65, r * 0.85, 0, 0, TAU);
  ctx.fill();
  ctx.fillRect(-r * 0.3, -r * 0.95, r * 0.6, r * 0.18);
  ctx.fillRect(-r * 0.26, r * 0.8, r * 0.52, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.96);
  ctx.lineTo(0, r * 1.45);
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function readSeasonCanvasColors(isDark: boolean): string[] {
  if (typeof window === "undefined") {
    return isDark ? ["#60A5FA", "#FACC15", "#F472B6"] : ["#2563EB", "#D97706", "#DB2777"];
  }
  const styles = window.getComputedStyle(document.documentElement);
  const primaryTriplet = styles.getPropertyValue("--primary").trim();
  const via = styles.getPropertyValue("--season-via").trim();
  const to = styles.getPropertyValue("--season-to").trim();

  const colors: string[] = [];
  if (primaryTriplet) colors.push(`hsl(${primaryTriplet})`);
  if (via) colors.push(via);
  if (to) colors.push(to);

  if (colors.length === 0) {
    return isDark ? ["#60A5FA", "#FACC15", "#34D399"] : ["#2563EB", "#D97706", "#059669"];
  }
  return colors;
}

function densityMultiplier(density: ParticleDensity): number {
  if (density === "subtle") return 0.55;
  if (density === "lively") return 1.45;
  return 1;
}

function velocityForMotion(
  motion: ParticleMotion,
  baseSpeed: number
): { vx: number; vy: number } {
  if (motion === "rise") {
    return { vx: (Math.random() - 0.5) * 0.25, vy: -baseSpeed };
  }
  if (motion === "drift") {
    return {
      vx: (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.4),
      vy: (Math.random() - 0.5) * 0.28,
    };
  }
  return { vx: (Math.random() - 0.5) * 0.28, vy: baseSpeed };
}

const FRAME_INTERVAL_MS = 33; // ~30 FPS keeps ambient motion smooth while halving GPU/blur work
const EMOJI_SPRITE_CACHE = new Map<string, HTMLCanvasElement>();

/** Pre-render each unique emoji once into a tiny offscreen canvas so drawing uses fast drawImage(). */
function buildEmojiSprites(emojis: string[]): Map<string, HTMLCanvasElement> {
  if (typeof document === "undefined") return EMOJI_SPRITE_CACHE;
  const spriteSize = 48;
  for (const glyph of emojis) {
    if (EMOJI_SPRITE_CACHE.has(glyph)) continue;
    const off = document.createElement("canvas");
    off.width = spriteSize;
    off.height = spriteSize;
    const octx = off.getContext("2d");
    if (!octx) continue;
    octx.font =
      '32px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    octx.textAlign = "center";
    octx.textBaseline = "middle";
    octx.fillText(glyph, spriteSize / 2, spriteSize / 2 + 2);
    EMOJI_SPRITE_CACHE.set(glyph, off);
  }
  return EMOJI_SPRITE_CACHE;
}

function makeParticles(params: {
  shape: ParticleShape;
  motion: ParticleMotion;
  density: ParticleDensity;
  emojis: string[];
  useSeasonColors: boolean;
  w: number;
  h: number;
  isDark: boolean;
}): Particle[] {
  const { shape, motion, density, emojis, useSeasonColors, w, h, isDark } = params;
  if (shape === "none") return [];

  const area = w * h;
  const densityCap = density === "subtle" ? 14 : density === "lively" ? 36 : 24;
  const areaScaled = Math.max(10, Math.floor(area / 52000));
  const count = Math.min(densityCap, Math.max(8, Math.round(areaScaled * densityMultiplier(density))));
  const seasonColors = useSeasonColors ? readSeasonCanvasColors(isDark) : null;
  const items: Particle[] = [];

  for (let i = 0; i < count; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const phase = Math.random() * TAU;

    if (shape === "emoji") {
      const pool = emojis.length > 0 ? emojis : ["✨", "🎉", "⭐"];
      const { vx, vy } = velocityForMotion(motion, 0.26 + Math.random() * 0.42);
      items.push({
        x,
        y,
        vx,
        vy,
        size: 13 + Math.random() * 9,
        rot: (Math.random() - 0.5) * 0.35,
        vrot: (Math.random() - 0.5) * 0.008,
        phase,
        kind: 0,
        color: "#FFFFFF",
        alpha: isDark ? 0.5 : 0.42,
        emoji: pool[i % pool.length],
      });
      continue;
    }

    if (shape === "snow") {
      const isCrystal = i % 3 === 0;
      const isBokeh = i % 11 === 0;
      const { vx, vy } = velocityForMotion(
        motion,
        isBokeh ? 0.12 + Math.random() * 0.15 : 0.35 + Math.random() * 0.65
      );
      items.push({
        x,
        y,
        vx,
        vy,
        size: isBokeh
          ? 14 + Math.random() * 14
          : isCrystal
          ? 4.5 + Math.random() * 4.5
          : 1.8 + Math.random() * 2.8,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 0.008,
        phase,
        kind: isBokeh ? 2 : isCrystal ? 1 : 0,
        color: seasonColors
          ? seasonColors[i % seasonColors.length]!
          : isBokeh
          ? i % 2 === 0
            ? isDark
              ? "rgba(250,204,21,0.12)"
              : "rgba(234,179,8,0.11)"
            : isDark
            ? "rgba(248,113,113,0.11)"
            : "rgba(220,38,38,0.08)"
          : isDark
          ? "rgba(240,253,244,0.65)"
          : "rgba(22,120,70,0.28)",
        alpha: isBokeh
          ? seasonColors
            ? 0.1
            : 1
          : isDark
          ? 0.35 + Math.random() * 0.45
          : 0.25 + Math.random() * 0.35,
      });
    } else if (shape === "confetti") {
      const isCap = i % 9 === 0;
      const cols =
        seasonColors ??
        (isDark
          ? ["#FACC15", "#60A5FA", "#FDE047", "#93C5FD"]
          : ["#CA8A04", "#1D4ED8", "#D97706", "#3B82F6"]);
      const { vx, vy } = velocityForMotion(motion, 0.28 + Math.random() * 0.5);
      items.push({
        x,
        y,
        vx,
        vy,
        size: isCap ? 9 + Math.random() * 5 : 4 + Math.random() * 4,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 0.02,
        phase,
        kind: isCap ? 1 : 0,
        color: cols[i % cols.length]!,
        alpha: isCap ? (isDark ? 0.22 : 0.14) : isDark ? 0.42 : 0.28,
      });
    } else if (shape === "sparks") {
      const isGear = i % 10 === 0;
      const cols =
        seasonColors ??
        (isDark ? ["#F59E0B", "#FB923C", "#FCD34D"] : ["#B45309", "#EA580C", "#D97706"]);
      const { vx, vy } = velocityForMotion(
        motion,
        isGear ? 0.08 + Math.random() * 0.1 : 0.35 + Math.random() * 0.6
      );
      items.push({
        x,
        y,
        vx,
        vy,
        size: isGear ? 16 + Math.random() * 14 : 2 + Math.random() * 2.5,
        rot: Math.random() * TAU,
        vrot: (i % 2 === 0 ? 1 : -1) * (0.004 + Math.random() * 0.006),
        phase,
        kind: isGear ? 1 : 0,
        color: cols[i % cols.length]!,
        alpha: isGear ? (isDark ? 0.14 : 0.1) : isDark ? 0.48 : 0.32,
      });
    } else if (shape === "stars") {
      const isStar = i % 3 !== 0;
      const cols =
        seasonColors ??
        (isDark ? ["#FACC15", "#60A5FA", "#F87171"] : ["#CA8A04", "#1D4ED8", "#DC2626"]);
      const { vx, vy } = velocityForMotion(motion, 0.18 + Math.random() * 0.35);
      items.push({
        x,
        y,
        vx,
        vy,
        size: isStar ? 4 + Math.random() * 4.5 : 6 + Math.random() * 5,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 0.012,
        phase,
        kind: isStar ? 0 : 1,
        color: seasonColors
          ? seasonColors[i % seasonColors.length]!
          : isStar
          ? isDark
            ? "#FACC15"
            : "#CA8A04"
          : cols[i % cols.length]!,
        alpha: isDark ? 0.36 : 0.24,
      });
    } else if (shape === "wisps") {
      const isBat = i % 7 === 0;
      const cols =
        seasonColors ??
        (isDark ? ["#FB923C", "#A855F7", "#C084FC"] : ["#EA580C", "#7E22CE", "#581C87"]);
      const base = velocityForMotion(motion, 0.22 + Math.random() * 0.35);
      items.push({
        x,
        y,
        vx: isBat ? (i % 2 === 0 ? 0.55 : -0.55) : base.vx,
        vy: isBat ? (Math.random() - 0.5) * 0.2 : base.vy,
        size: isBat ? 10 + Math.random() * 6 : 3 + Math.random() * 4,
        rot: 0,
        vrot: 0,
        phase,
        kind: isBat ? 1 : 0,
        color: cols[i % cols.length]!,
        alpha: isBat ? (isDark ? 0.3 : 0.18) : isDark ? 0.38 : 0.24,
      });
    } else if (shape === "hearts") {
      const cols =
        seasonColors ??
        (isDark ? ["#FB7185", "#F472B6", "#FDE047"] : ["#E11D48", "#EC4899", "#F43F5E"]);
      const { vx, vy } = velocityForMotion(motion, 0.25 + Math.random() * 0.42);
      items.push({
        x,
        y,
        vx,
        vy,
        size: 4.5 + Math.random() * 5.5,
        rot: (Math.random() - 0.5) * 0.3,
        vrot: (Math.random() - 0.5) * 0.008,
        phase,
        kind: 0,
        color: cols[i % cols.length]!,
        alpha: isDark ? 0.36 : 0.24,
      });
    } else if (shape === "petals") {
      const cols =
        seasonColors ??
        (isDark ? ["#F9A8D4", "#FDE047", "#86EFAC"] : ["#EC4899", "#F59E0B", "#10B981"]);
      const { vx, vy } = velocityForMotion(motion, 0.24 + Math.random() * 0.4);
      items.push({
        x,
        y,
        vx,
        vy,
        size: 5 + Math.random() * 5.5,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 0.018,
        phase,
        kind: 0,
        color: cols[i % cols.length]!,
        alpha: isDark ? 0.34 : 0.24,
      });
    } else if (shape === "lanterns") {
      const cols =
        seasonColors ??
        (isDark ? ["#F87171", "#FACC15", "#FB923C"] : ["#DC2626", "#D97706", "#EA580C"]);
      const { vx, vy } = velocityForMotion(motion, 0.18 + Math.random() * 0.34);
      items.push({
        x,
        y,
        vx,
        vy,
        size: 6 + Math.random() * 6,
        rot: (Math.random() - 0.5) * 0.15,
        vrot: 0,
        phase,
        kind: 0,
        color: cols[i % cols.length]!,
        alpha: isDark ? 0.36 : 0.24,
      });
    } else {
      // bubbles
      const cols =
        seasonColors ??
        (isDark ? ["#38BDF8", "#818CF8", "#34D399"] : ["#0284C7", "#6366F1", "#10B981"]);
      const { vx, vy } = velocityForMotion(motion, 0.2 + Math.random() * 0.35);
      items.push({
        x,
        y,
        vx,
        vy,
        size: 5 + Math.random() * 10,
        rot: 0,
        vrot: 0,
        phase,
        kind: 0,
        color: cols[i % cols.length]!,
        alpha: isDark ? 0.26 : 0.18,
      });
    }
  }
  return items;
}

export function SeasonalBackground({
  config,
  palette,
  colorSignature = null,
}: {
  config?: ResolvedMotifConfig | null;
  palette?: PresetPaletteKey | null;
  colorSignature?: string | null;
}) {
  const resolved = config ?? (palette ? resolveMotifConfig(palette, palette, null) : null);
  const bg = resolved?.background;
  const presetHint = resolved?.presetHint ?? palette ?? null;

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const resetScrollRef = React.useRef<(() => void) | null>(null);
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  React.useEffect(() => {
    resetScrollRef.current?.();
  }, [pathname]);

  const shape: ParticleShape = bg?.enabled ? bg.shape : "none";
  const motion: ParticleMotion = bg?.motion ?? "fall";
  const density: ParticleDensity = bg?.density ?? "normal";
  const useSeasonColors = bg?.useSeasonColors ?? true;
  const emojiKey = (bg?.emojis ?? []).join("|");
  const themeReady = resolvedTheme !== undefined;

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !themeReady) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (shape === "none") {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.style.opacity = "0";
      return;
    }

    let cancelled = false;
    let raf = 0;
    let resizeTimer = 0;
    let cleanupListeners: (() => void) | null = null;

    const startTimer = window.setTimeout(() => {
      if (cancelled) return;

      const emojis = emojiKey ? emojiKey.split("|") : [];
      const emojiPool = emojis.length > 0 ? emojis : ["✨", "🎉", "⭐"];
      const emojiSprites = shape === "emoji" ? buildEmojiSprites(emojiPool) : null;
      const reduceMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let width = window.innerWidth;
      let height = window.innerHeight;
      let particles = makeParticles({
        shape,
        motion,
        density,
        emojis,
        useSeasonColors,
        w: width,
        h: height,
        isDark,
      });

      const resize = () => {
        // Cap DPR to 1 for soft ambient decor — cuts fill cost 4x on HiDPI displays.
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width);
        canvas.height = Math.floor(height);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        particles = makeParticles({
          shape,
          motion,
          density,
          emojis,
          useSeasonColors,
          w: width,
          h: height,
          isDark,
        });
      };

      resize();

      let t = 0;
      let lastDraw = 0;
      let lastScrollY = typeof window !== "undefined" ? window.scrollY : 0;
      let scrollDelta = 0;

      const drawFrame = (now: number, force = false) => {
        if (!force && lastDraw !== 0 && now - lastDraw < FRAME_INTERVAL_MS) {
          if (!reduceMotion && !document.hidden) {
            raf = window.requestAnimationFrame((ts) => drawFrame(ts));
          }
          return;
        }
        const dt = lastDraw === 0 ? 1 : Math.min((now - lastDraw) / 16.67, 2.5);
        lastDraw = now;

        // Mirror NetworkBackground: smooth vertical scroll parallax with wrap-around
        const rawShift = scrollDelta * 0.55;
        const scrollShift = Math.max(-20, Math.min(20, rawShift));
        scrollDelta = 0;

        ctx.clearRect(0, 0, width, height);
        t += 0.016 * dt;

        for (const p of particles) {
          const pad = p.size * 2 + 16;
          const spanX = width + 2 * pad;
          const spanY = height + 2 * pad;

          if (!reduceMotion) {
            p.x += (p.vx + Math.sin(t + p.phase) * 0.22) * dt;
            p.y += p.vy * dt - scrollShift;
            p.rot += p.vrot * dt;
          } else if (scrollShift !== 0) {
            p.y -= scrollShift;
          }

          if (spanX > 0 && (p.x < -pad || p.x > width + pad)) {
            p.x = ((((p.x + pad) % spanX) + spanX) % spanX) - pad;
          }
          if (spanY > 0 && (p.y < -pad || p.y > height + pad)) {
            p.y = ((((p.y + pad) % spanY) + spanY) % spanY) - pad;
          }

          ctx.save();
          ctx.translate(p.x, p.y);
          if (p.rot !== 0) ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha;

          if (shape === "emoji" && p.emoji) {
            const sprite = emojiSprites?.get(p.emoji);
            if (sprite) {
              const drawSize = p.size * 1.45;
              ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
            }
          } else {
            ctx.fillStyle = p.color;
            ctx.strokeStyle = p.color;
            if (shape === "snow") {
              if (p.kind === 1) {
                ctx.lineWidth = 1.1;
                drawSnowflake(ctx, p.size);
              } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size, 0, TAU);
                ctx.fill();
              }
            } else if (shape === "confetti") {
              if (p.kind === 1) {
                drawMortarboard(ctx, p.size);
              } else {
                ctx.fillRect(-p.size * 0.5, -p.size * 0.25, p.size, p.size * 0.5);
              }
            } else if (shape === "sparks") {
              if (p.kind === 1) {
                ctx.lineWidth = 1.5;
                drawGear(ctx, p.size);
              } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size, 0, TAU);
                ctx.fill();
              }
            } else if (shape === "stars") {
              if (p.kind === 0) {
                drawStar(ctx, p.size, 5);
              } else {
                ctx.fillRect(-p.size * 0.65, -1.5, p.size * 1.3, 3);
              }
            } else if (shape === "wisps") {
              if (p.kind === 1) {
                drawBat(ctx, p.size, t * 5 + p.phase);
              } else {
                ctx.beginPath();
                ctx.arc(0, 0, p.size, 0, TAU);
                ctx.fill();
              }
            } else if (shape === "hearts") {
              drawHeart(ctx, p.size);
            } else if (shape === "petals") {
              drawPetal(ctx, p.size);
            } else if (shape === "lanterns") {
              drawLantern(ctx, p.size);
            } else if (shape === "bubbles") {
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.arc(0, 0, p.size, 0, TAU);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(-p.size * 0.3, -p.size * 0.3, p.size * 0.2, 0, TAU);
              ctx.fill();
            }
          }

          ctx.restore();
        }

        if (!reduceMotion && !document.hidden) {
          raf = window.requestAnimationFrame((ts) => drawFrame(ts));
        }
      };

      drawFrame(performance.now(), true);
      canvas.style.opacity = "1";

      resetScrollRef.current = () => {
        lastScrollY = typeof window !== "undefined" ? window.scrollY : 0;
        scrollDelta = 0;
      };

      const onScroll = () => {
        const currentScrollY = window.scrollY;
        const diff = currentScrollY - lastScrollY;
        lastScrollY = currentScrollY;
        if (Math.abs(diff) < 150) {
          scrollDelta += diff;
        } else {
          scrollDelta = 0;
        }
        if (reduceMotion) {
          drawFrame(performance.now(), true);
        }
      };

      const onResize = () => {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          resize();
          if (reduceMotion) drawFrame(performance.now(), true);
        }, 150);
      };

      const onVisibility = () => {
        if (!document.hidden && !reduceMotion) {
          lastDraw = 0;
          window.cancelAnimationFrame(raf);
          raf = window.requestAnimationFrame((ts) => drawFrame(ts));
        }
      };

      window.addEventListener("resize", onResize);
      window.addEventListener("scroll", onScroll, { passive: true });
      document.addEventListener("visibilitychange", onVisibility);

      cleanupListeners = () => {
        window.removeEventListener("resize", onResize);
        window.removeEventListener("scroll", onScroll);
        document.removeEventListener("visibilitychange", onVisibility);
      };
    }, 400);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      window.cancelAnimationFrame(raf);
      window.clearTimeout(resizeTimer);
      resetScrollRef.current = null;
      cleanupListeners?.();
    };
  }, [themeReady, shape, motion, density, emojiKey, useSeasonColors, isDark, colorSignature]);

  if (!bg?.enabled) return null;

  const useClassicBackdrop = Boolean(presetHint && !useSeasonColors);

  return (
    <div
      aria-hidden="true"
      style={
        useClassicBackdrop
          ? { contain: "strict" }
          : { ...DYNAMIC_BACKDROP_STYLE, contain: "strict" }
      }
      className={`fixed inset-0 z-0 pointer-events-none overflow-hidden transition-colors duration-500 ${
        useClassicBackdrop && presetHint ? BACKDROP_CLASS[presetHint] : "bg-background"
      }`}
    >
      <canvas
        ref={canvasRef}
        style={{ opacity: 0 }}
        className="block h-full w-full transition-opacity duration-300"
      />
    </div>
  );
}
