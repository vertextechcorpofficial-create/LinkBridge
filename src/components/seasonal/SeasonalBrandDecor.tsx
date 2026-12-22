// src/components/seasonal/SeasonalBrandDecor.tsx
"use client";

import * as React from "react";
import { useTheme } from "next-themes";
import type { PresetPaletteKey } from "@/modules/public/site-season/palettes";
import {
  formatMotifAssetUrl,
  resolveMotifConfig,
  type LogoAccessory,
  type ResolvedMotifConfig,
  type SidebarTrim,
} from "@/modules/public/site-season/motif-config";

/**
 * Small handcrafted SVG, emoji, or uploaded PNG/WebP sticker perched over the brand logo corner.
 */
export function SeasonalLogoAccessory({
  config,
  palette,
}: {
  config?: ResolvedMotifConfig | null;
  palette?: PresetPaletteKey | null;
}) {
  const resolved = config ?? (palette ? resolveMotifConfig(palette, palette, null) : null);
  const logo = resolved?.logo;
  if (!logo || !logo.enabled || logo.accessory === "none") return null;

  const accessory: LogoAccessory = logo.accessory;

  if (accessory === "upload") {
    const url = formatMotifAssetUrl(logo.assetId);
    if (!url) return null;
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={url}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-2.5 -left-2 h-6 w-6 object-contain drop-shadow-xs z-20 season-anim-sticker-float motion-reduce:animate-none"
      />
    );
  }

  if (accessory === "emoji") {
    if (!logo.emoji) return null;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-2.5 -left-2 text-base leading-none drop-shadow-xs z-20 season-anim-sticker-float motion-reduce:animate-none"
      >
        {logo.emoji}
      </span>
    );
  }

  if (accessory === "santa_hat") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 36 28"
        className="pointer-events-none select-none absolute -top-2.5 -left-2 h-6 w-7 -rotate-12 drop-shadow-xs z-20"
      >
        <g className="season-anim-hat-rock motion-reduce:animate-none">
          <path d="M5 21 C8 8, 19 3, 30 9 C24 10, 21 15, 22 21 Z" fill="#DC2626" />
          <path
            d="M7 20 C10 10, 18 6, 26 9"
            stroke="#EF4444"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
            opacity="0.7"
          />
          <circle cx="30" cy="10" r="3.4" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
          <rect x="3" y="19" width="21" height="5.2" rx="2.6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.6" />
        </g>
      </svg>
    );
  }

  if (accessory === "mortarboard") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 38 26"
        className="pointer-events-none select-none absolute -top-2.5 -left-1.5 h-5 w-7 -rotate-10 drop-shadow-xs z-20"
      >
        <g className="season-anim-hat-rock motion-reduce:animate-none">
          <polygon points="19,3 35,10 19,17 3,10" fill="#1E3A8A" stroke="#FACC15" strokeWidth="1" />
          <path d="M10 13.5 V19 C10 21, 28 21, 28 19 V13.5" fill="#172554" />
          <g className="season-anim-pendulum motion-reduce:animate-none">
            <path d="M31 11.5 V20" stroke="#FACC15" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="31" cy="21" r="2" fill="#FACC15" />
          </g>
        </g>
      </svg>
    );
  }

  if (accessory === "hard_hat") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 36 24"
        className="pointer-events-none select-none absolute -top-2.5 -left-1 h-5 w-7 -rotate-6 drop-shadow-xs z-20"
      >
        <g className="season-anim-hat-rock motion-reduce:animate-none">
          <path d="M6 17 C6 8, 12 4, 18 4 C24 4, 30 8, 30 17 Z" fill="#F59E0B" />
          <rect x="16" y="4.5" width="4" height="12" rx="1.5" fill="#FDE68A" opacity="0.75" />
          <rect x="3" y="16" width="30" height="4" rx="2" fill="#D97706" />
        </g>
      </svg>
    );
  }

  if (accessory === "ph_sun") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 28 28"
        className="pointer-events-none select-none absolute -top-2 -right-2 h-5 w-5 drop-shadow-xs z-20"
      >
        <g
          stroke="#FACC15"
          strokeWidth="1.9"
          strokeLinecap="round"
          className="season-anim-slow-spin motion-reduce:animate-none"
        >
          <line x1="14" y1="2" x2="14" y2="6" />
          <line x1="14" y1="22" x2="14" y2="26" />
          <line x1="2" y1="14" x2="6" y2="14" />
          <line x1="22" y1="14" x2="26" y2="14" />
          <line x1="5.5" y1="5.5" x2="8.4" y2="8.4" />
          <line x1="19.6" y1="19.6" x2="22.5" y2="22.5" />
          <line x1="22.5" y1="5.5" x2="19.6" y2="8.4" />
          <line x1="8.4" y1="19.6" x2="5.5" y2="22.5" />
        </g>
        <circle cx="14" cy="14" r="5" fill="#FACC15" stroke="#B45309" strokeWidth="0.7" />
      </svg>
    );
  }

  if (accessory === "witch_hat") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 36 28"
        className="pointer-events-none select-none absolute -top-3 -left-1.5 h-6 w-7 -rotate-12 drop-shadow-xs z-20"
      >
        <g className="season-anim-hat-rock motion-reduce:animate-none">
          <path d="M10 21 L18 3 L26 21 Z" fill="#581C87" />
          <rect x="10.5" y="17" width="15" height="3" fill="#F97316" />
          <ellipse cx="18" cy="21.5" rx="14" ry="3.2" fill="#4C1D95" />
        </g>
      </svg>
    );
  }

  if (accessory === "heart") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 28 28"
        className="pointer-events-none select-none absolute -top-2 -right-2 h-5 w-5 rotate-12 drop-shadow-xs z-20"
      >
        <g className="season-anim-heart-pulse motion-reduce:animate-none">
          <path
            d="M14 24 C6 18, 3 13.5, 3 9.2 A5.5 5.5 0 0 1 14 7.5 A5.5 5.5 0 0 1 25 9.2 C25 13.5, 22 18, 14 24 Z"
            fill="#E11D48"
            stroke="#FFE4E6"
            strokeWidth="1"
          />
        </g>
      </svg>
    );
  }

  if (accessory === "lantern") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 28 32"
        className="pointer-events-none select-none absolute -top-2.5 -right-2 h-6 w-5 drop-shadow-xs z-20"
      >
        <g className="season-anim-pendulum motion-reduce:animate-none">
          <rect x="10" y="3" width="8" height="2.6" rx="1" fill="#FACC15" />
          <ellipse cx="14" cy="13.5" rx="8.5" ry="8" fill="#DC2626" stroke="#FACC15" strokeWidth="1" />
          <path d="M14 5.5 V21.5" stroke="#FDE047" strokeWidth="0.9" opacity="0.7" />
          <rect x="10.5" y="21" width="7" height="2.4" rx="1" fill="#FACC15" />
          <line x1="14" y1="23.5" x2="14" y2="29" stroke="#FACC15" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (accessory === "firework") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 28 28"
        className="pointer-events-none select-none absolute -top-2 -right-2 h-5 w-5 drop-shadow-xs z-20"
      >
        <path
          d="M14 2 L16.2 10.2 L24.5 12.5 L16.2 14.8 L14 23 L11.8 14.8 L3.5 12.5 L11.8 10.2 Z"
          fill="#FACC15"
          stroke="#F59E0B"
          strokeWidth="0.8"
          className="season-anim-spark-pulse motion-reduce:animate-none"
        />
        <circle
          cx="22"
          cy="5.5"
          r="1.8"
          fill="#38BDF8"
          className="animate-bulb-twinkle motion-reduce:animate-none"
          style={{ animationDelay: "0s" }}
        />
        <circle
          cx="5.5"
          cy="21"
          r="1.5"
          fill="#F472B6"
          className="animate-bulb-twinkle motion-reduce:animate-none"
          style={{ animationDelay: "1.2s" }}
        />
      </svg>
    );
  }

  if (accessory === "crown") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 36 24"
        className="pointer-events-none select-none absolute -top-3 -left-1 h-5 w-7 -rotate-10 drop-shadow-xs z-20"
      >
        <g className="season-anim-hat-rock motion-reduce:animate-none">
          <path
            d="M5 19 L3 7 L11 13 L18 4 L25 13 L33 7 L31 19 Z"
            fill="#FACC15"
            stroke="#B45309"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle
            cx="18"
            cy="4"
            r="1.8"
            fill="#FEF08A"
            className="animate-bulb-twinkle motion-reduce:animate-none"
          />
        </g>
      </svg>
    );
  }

  // flower
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      className="pointer-events-none select-none absolute -top-2 -right-2 h-5 w-5 drop-shadow-xs z-20"
    >
      <g className="season-anim-flower-sway motion-reduce:animate-none">
        <circle cx="14" cy="7" r="4.2" fill="#F472B6" />
        <circle cx="20.5" cy="11.8" r="4.2" fill="#FB7185" />
        <circle cx="18" cy="19.5" r="4.2" fill="#F472B6" />
        <circle cx="10" cy="19.5" r="4.2" fill="#FB7185" />
        <circle cx="7.5" cy="11.8" r="4.2" fill="#F472B6" />
        <circle cx="14" cy="14" r="3.4" fill="#FACC15" />
      </g>
    </svg>
  );
}

const LIGHT_BULBS_TOP = [
  { cx: 14, cy: 5.5, color: "#38BDF8", delay: "0s" },
  { cx: 40, cy: 7.5, color: "#EF4444", delay: "0.5s" },
  { cx: 68, cy: 8.5, color: "#22C55E", delay: "1.0s" },
  { cx: 96, cy: 4.5, color: "#FACC15", delay: "1.5s" },
  { cx: 122, cy: 7.2, color: "#EF4444", delay: "0.8s" },
  { cx: 142, cy: 5.2, color: "#22C55E", delay: "1.8s" },
];

const LIGHT_BULBS_BOTTOM = [
  { cx: 18, cy: 7.2, color: "#FACC15", delay: "0.4s" },
  { cx: 46, cy: 7.8, color: "#EF4444", delay: "1.1s" },
  { cx: 74, cy: 4.8, color: "#38BDF8", delay: "1.7s" },
  { cx: 104, cy: 7.5, color: "#22C55E", delay: "0.2s" },
  { cx: 134, cy: 7.0, color: "#FACC15", delay: "1.3s" },
];

/**
 * Festive horizontal trim above or below the sidebar brand title.
 */
export function SeasonalBrandTrim({
  config,
  palette,
  position,
}: {
  config?: ResolvedMotifConfig | null;
  palette?: PresetPaletteKey | null;
  position: "top" | "bottom";
}) {
  const resolved = config ?? (palette ? resolveMotifConfig(palette, palette, null) : null);
  const sidebar = resolved?.sidebar;
  if (!sidebar || !sidebar.enabled || sidebar.trim === "none") return null;

  const trim: SidebarTrim = sidebar.trim;

  if (trim === "string_lights") {
    const bulbs = position === "top" ? LIGHT_BULBS_TOP : LIGHT_BULBS_BOTTOM;
    const d =
      position === "top"
        ? "M 2 7 Q 26 2, 54 7 T 106 5 T 154 6"
        : "M 2 5 Q 32 10, 64 5 T 120 7 T 154 5";
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 156 12"
        className="pointer-events-none select-none w-full max-w-[148px] h-2.5 overflow-visible"
      >
        <path
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          className="text-sky-500/70 dark:text-sky-400/60"
        />
        {bulbs.map((b, i) => (
          <circle
            key={i}
            cx={b.cx}
            cy={b.cy}
            r="2.4"
            fill={b.color}
            className="animate-bulb-twinkle motion-reduce:animate-none"
            style={{ animationDelay: b.delay }}
          />
        ))}
      </svg>
    );
  }

  if (trim === "gold_trim") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 156 8"
        className="pointer-events-none select-none w-full max-w-[148px] h-2"
      >
        <path
          d="M 4 4 Q 40 1, 78 4 T 152 4"
          fill="none"
          stroke="#EAB308"
          strokeWidth="1.2"
          strokeOpacity="0.65"
          className="season-anim-ribbon-sheen motion-reduce:animate-none"
        />
        <circle
          cx="28"
          cy="3.2"
          r="1.6"
          fill="#FACC15"
          className="animate-bulb-twinkle motion-reduce:animate-none"
          style={{ animationDelay: "0s" }}
        />
        <circle
          cx="78"
          cy="4"
          r="1.9"
          fill="#FACC15"
          className="animate-bulb-twinkle motion-reduce:animate-none"
          style={{ animationDelay: "0.8s" }}
        />
        <circle
          cx="128"
          cy="4.8"
          r="1.6"
          fill="#FACC15"
          className="animate-bulb-twinkle motion-reduce:animate-none"
          style={{ animationDelay: "1.6s" }}
        />
      </svg>
    );
  }

  if (trim === "craft_trim") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 156 6"
        className="pointer-events-none select-none w-full max-w-[148px] h-1.5"
      >
        <line
          x1="4"
          y1="3"
          x2="152"
          y2="3"
          stroke="#F59E0B"
          strokeWidth="1.4"
          strokeDasharray="6 4"
          strokeOpacity="0.65"
          className="season-anim-dash-glide motion-reduce:animate-none"
        />
      </svg>
    );
  }

  if (trim === "tri_ribbon") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 156 8"
        className="pointer-events-none select-none w-full max-w-[148px] h-2"
      >
        <path
          d="M 4 4 Q 28 1.5, 52 4"
          fill="none"
          stroke="#2563EB"
          strokeWidth="1.6"
          strokeOpacity="0.8"
          className="season-anim-ribbon-sheen motion-reduce:animate-none"
          style={{ animationDelay: "0s" }}
        />
        <path
          d="M 52 4 Q 78 6.5, 104 4"
          fill="none"
          stroke="#DC2626"
          strokeWidth="1.6"
          strokeOpacity="0.8"
          className="season-anim-ribbon-sheen motion-reduce:animate-none"
          style={{ animationDelay: "0.7s" }}
        />
        <path
          d="M 104 4 Q 128 1.5, 152 4"
          fill="none"
          stroke="#EAB308"
          strokeWidth="1.6"
          strokeOpacity="0.9"
          className="season-anim-ribbon-sheen motion-reduce:animate-none"
          style={{ animationDelay: "1.4s" }}
        />
      </svg>
    );
  }

  if (trim === "glowing_garland") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 156 10"
        className="pointer-events-none select-none w-full max-w-[148px] h-2.5"
      >
        <path
          d="M 2 3 Q 38 9, 78 3 T 154 3"
          fill="none"
          stroke="#9333EA"
          strokeWidth="1"
          strokeOpacity="0.6"
        />
        {[24, 62, 100, 134].map((cx, i) => (
          <circle
            key={cx}
            cx={cx}
            cy={5.5}
            r="2"
            fill={i % 2 === 0 ? "#F97316" : "#A855F7"}
            className="animate-bulb-twinkle motion-reduce:animate-none"
            style={{ animationDelay: `${i * 0.6}s` }}
          />
        ))}
      </svg>
    );
  }

  // gradient_line (dynamically matches active season primary/via/to)
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none select-none w-full max-w-[148px] h-[2px] rounded-full bg-gradient-to-r from-primary via-[var(--season-via)] to-[var(--season-to)] opacity-75 my-0.5 season-anim-gradient-flow motion-reduce:animate-none"
    />
  );
}

/**
 * Sparse, low-opacity ambient particles confined inside the dashboard sidebar.
 */
export function SeasonalSidebarAmbient({
  config,
  palette,
  colorSignature = null,
}: {
  config?: ResolvedMotifConfig | null;
  palette?: PresetPaletteKey | null;
  colorSignature?: string | null;
}) {
  const resolved = config ?? (palette ? resolveMotifConfig(palette, palette, null) : null);
  const sidebar = resolved?.sidebar;
  const bg = resolved?.background;

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  const active = Boolean(sidebar?.enabled && sidebar.particles);
  const shape = bg?.shape ?? "snow";
  const motion = bg?.motion ?? "fall";
  const emojiKey = (bg?.emojis ?? []).join("|");
  const presetHint = resolved?.presetHint ?? palette ?? null;
  const useSeasonColors = bg?.useSeasonColors ?? true;

  React.useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas || !canvas.parentElement) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const parent = canvas.parentElement;
    let w = parent.clientWidth || 240;
    let h = parent.clientHeight || 640;

    const resize = () => {
      w = parent.clientWidth || 240;
      h = parent.clientHeight || 640;
      canvas.width = Math.floor(w);
      canvas.height = Math.floor(h);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };
    resize();

    const presetColors: Record<PresetPaletteKey, string> = {
      christmas: isDark ? "rgba(240,253,244,0.34)" : "rgba(22,120,70,0.22)",
      graduation: isDark ? "rgba(250,204,21,0.32)" : "rgba(202,138,4,0.24)",
      labor: isDark ? "rgba(251,146,60,0.34)" : "rgba(217,119,6,0.22)",
      independence: isDark ? "rgba(250,204,21,0.32)" : "rgba(37,99,235,0.22)",
      halloween: isDark ? "rgba(192,132,252,0.32)" : "rgba(126,34,206,0.2)",
      valentines: isDark ? "rgba(244,114,182,0.34)" : "rgba(190,24,93,0.22)",
      lunar: isDark ? "rgba(250,204,21,0.34)" : "rgba(217,119,6,0.24)",
      newyear: isDark ? "rgba(167,139,250,0.34)" : "rgba(109,40,217,0.22)",
      summer: isDark ? "rgba(45,212,191,0.32)" : "rgba(8,145,178,0.22)",
    };

    const primaryTriplet = window.getComputedStyle(document.documentElement).getPropertyValue("--primary").trim();
    const strokeOrFill =
      !useSeasonColors && presetHint
        ? presetColors[presetHint]
        : primaryTriplet
        ? `hsl(${primaryTriplet} / ${isDark ? 0.34 : 0.24})`
        : isDark
        ? "rgba(240,253,244,0.3)"
        : "rgba(37,99,235,0.2)";

    const emojis = emojiKey ? emojiKey.split("|") : [];
    const spriteMap = new Map<string, HTMLCanvasElement>();
    if (shape === "emoji" && emojis.length > 0) {
      for (const glyph of emojis) {
        if (spriteMap.has(glyph)) continue;
        const off = document.createElement("canvas");
        off.width = 24;
        off.height = 24;
        const octx = off.getContext("2d");
        if (!octx) continue;
        octx.font = '14px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        octx.textAlign = "center";
        octx.textBaseline = "middle";
        octx.fillText(glyph, 12, 13);
        spriteMap.set(glyph, off);
      }
    }

    const specks = Array.from({ length: 10 }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 2 + Math.random() * 3.5,
      vy:
        motion === "rise"
          ? -(0.18 + Math.random() * 0.25)
          : motion === "drift"
          ? (Math.random() - 0.5) * 0.2
          : 0.2 + Math.random() * 0.35,
      phase: i * 0.7,
      emoji: emojis.length > 0 ? emojis[i % emojis.length] : undefined,
    }));

    let raf = 0;
    let t = 0;
    let lastDraw = 0;

    const draw = (now: number) => {
      if (lastDraw !== 0 && now - lastDraw < 33) {
        if (!reduceMotion && !document.hidden) {
          raf = window.requestAnimationFrame(draw);
        }
        return;
      }
      const dt = lastDraw === 0 ? 1 : Math.min((now - lastDraw) / 16.67, 2.5);
      lastDraw = now;

      ctx.clearRect(0, 0, w, h);
      t += 0.016 * dt;
      ctx.fillStyle = strokeOrFill;
      ctx.strokeStyle = strokeOrFill;
      ctx.lineWidth = 0.9;

      for (const s of specks) {
        if (!reduceMotion) {
          s.y += s.vy * dt;
          s.x += Math.sin(t + s.phase) * 0.16 * dt;
          if (s.y > h + 8) s.y = -8;
          if (s.y < -8) s.y = h + 8;
          if (s.x > w + 8) s.x = -8;
          if (s.x < -8) s.x = w + 8;
        }

        ctx.save();
        ctx.translate(s.x, s.y);
        if (shape === "emoji" && s.emoji) {
          const sprite = spriteMap.get(s.emoji);
          if (sprite) {
            ctx.globalAlpha = isDark ? 0.36 : 0.28;
            ctx.drawImage(sprite, -8, -8, 16, 16);
          }
        } else if (shape === "snow" && s.r > 3.6) {
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r);
          }
          ctx.stroke();
        } else if (shape === "confetti") {
          ctx.rotate(t * 0.5 + s.phase);
          ctx.fillRect(-s.r * 0.5, -s.r * 0.25, s.r, s.r * 0.5);
        } else if (shape === "stars") {
          ctx.rotate(t * 0.35 + s.phase);
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const rad = k % 2 === 0 ? s.r : s.r * 0.45;
            const a = (k * Math.PI) / 5 - Math.PI / 2;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
          ctx.fill();
        } else if (shape === "hearts") {
          const r = s.r * 0.95;
          ctx.beginPath();
          ctx.moveTo(0, r * 0.72);
          ctx.bezierCurveTo(-r * 1.15, r * 0.05, -r * 0.95, -r * 0.85, 0, -r * 0.28);
          ctx.bezierCurveTo(r * 0.95, -r * 0.85, r * 1.15, r * 0.05, 0, r * 0.72);
          ctx.closePath();
          ctx.fill();
        } else if (shape === "petals") {
          ctx.rotate(t * 0.4 + s.phase);
          ctx.beginPath();
          ctx.moveTo(0, -s.r);
          ctx.quadraticCurveTo(s.r * 0.85, -s.r * 0.15, 0, s.r);
          ctx.quadraticCurveTo(-s.r * 0.85, -s.r * 0.15, 0, -s.r);
          ctx.closePath();
          ctx.fill();
        } else if (shape === "lanterns") {
          ctx.beginPath();
          ctx.ellipse(0, 0, s.r * 0.65, s.r * 0.85, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, s.r * 0.85);
          ctx.lineTo(0, s.r * 1.35);
          ctx.stroke();
        } else if (shape === "sparks") {
          ctx.rotate(t * 0.4 + s.phase);
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2;
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * s.r, Math.sin(a) * s.r);
          }
          ctx.stroke();
        } else if (shape === "wisps") {
          ctx.globalAlpha = 0.55 + Math.sin(t * 2 + s.phase) * 0.3;
          ctx.beginPath();
          ctx.arc(0, 0, s.r * 0.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (shape === "bubbles") {
          ctx.beginPath();
          ctx.arc(0, 0, s.r * 0.9, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, s.r * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (!reduceMotion && !document.hidden) {
        raf = window.requestAnimationFrame(draw);
      }
    };

    draw(performance.now());
    const onVisibility = () => {
      if (!document.hidden && !reduceMotion) {
        lastDraw = 0;
        window.cancelAnimationFrame(raf);
        raf = window.requestAnimationFrame(draw);
      }
    };
    const ro = new ResizeObserver(resize);
    ro.observe(parent);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, shape, motion, emojiKey, presetHint, useSeasonColors, isDark, colorSignature]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}
