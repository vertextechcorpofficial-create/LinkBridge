// src/components/seasonal/SeasonalElementAccents.tsx
"use client";

import * as React from "react";
import type { PresetPaletteKey } from "@/modules/public/site-season/palettes";
import {
  formatMotifAssetUrl,
  resolveMotifConfig,
  type LogoAccessory,
  type PatternStyle,
  type ResolvedMotifConfig,
  type SearchAccentStyle,
} from "@/modules/public/site-season/motif-config";

function resolveSearchStyle(
  style: SearchAccentStyle,
  logoAccessory: LogoAccessory
): Exclude<SearchAccentStyle, "match_logo"> {
  if (style !== "match_logo") return style;
  const map: Record<LogoAccessory, Exclude<SearchAccentStyle, "match_logo">> = {
    none: "none",
    santa_hat: "holly",
    mortarboard: "cap",
    hard_hat: "sparkle",
    ph_sun: "ribbon",
    witch_hat: "moon",
    heart: "heart",
    lantern: "lantern",
    firework: "firework",
    crown: "sparkle",
    flower: "flower",
    emoji: "emoji",
    upload: "upload",
  };
  return map[logoAccessory] ?? "none";
}

/**
 * Small, tasteful corner ornament perched on hero search bars (HomeSearchBar, JobHeroBanner).
 * Pointer-events-none and aria-hidden so it never interferes with typing or focus.
 */
export function SeasonalSearchAccent({
  config,
  palette,
}: {
  config?: ResolvedMotifConfig | null;
  palette?: PresetPaletteKey | null;
}) {
  const resolved = config ?? (palette ? resolveMotifConfig(palette, palette, null) : null);
  if (!resolved || !resolved.search.enabled) return null;

  const style = resolveSearchStyle(resolved.search.style, resolved.logo.accessory);
  if (style === "none") return null;

  if (style === "upload") {
    const url = formatMotifAssetUrl(resolved.logo.assetId);
    if (!url) return null;
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={url}
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-2.5 -right-2 h-6 w-6 object-contain drop-shadow-xs z-20"
      />
    );
  }

  if (style === "emoji") {
    const emoji = resolved.logo.emoji || resolved.background.emojis[0];
    if (!emoji) return null;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-2.5 -right-1.5 text-base leading-none drop-shadow-xs z-20"
      >
        {emoji}
      </span>
    );
  }

  if (style === "holly") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 44 30"
        className="pointer-events-none select-none absolute -top-2.5 -right-2 h-6 w-9 drop-shadow-xs z-20"
      >
        <path d="M22 15 C14 8, 6 9, 4 16 C11 19, 17 19, 22 15 Z" fill="#15803D" />
        <path d="M22 15 C30 8, 38 9, 40 16 C33 19, 27 19, 22 15 Z" fill="#166534" />
        <path d="M22 15 C20 6, 24 3, 29 5 C28 10, 25 13, 22 15 Z" fill="#22C55E" opacity="0.85" />
        <circle cx="22" cy="16" r="2.7" fill="#DC2626" />
        <circle cx="18.2" cy="18.4" r="2.3" fill="#EF4444" />
        <circle cx="25.8" cy="18.2" r="2.3" fill="#B91C1C" />
        <circle cx="21.3" cy="15.1" r="0.8" fill="#FEE2E2" />
      </svg>
    );
  }

  if (style === "cap") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 40 28"
        className="pointer-events-none select-none absolute -top-2.5 -right-1.5 h-6 w-8 drop-shadow-xs z-20"
      >
        <polygon points="20,4 36,11 20,18 4,11" fill="#1E3A8A" stroke="#FACC15" strokeWidth="1.1" />
        <path d="M12 14.5 V20 C12 22, 28 22, 28 20 V14.5" fill="#172554" />
        <path d="M32 12.5 V21" stroke="#FACC15" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="32" cy="22" r="2" fill="#FACC15" />
      </svg>
    );
  }

  if (style === "sparkle") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 36 28"
        className="pointer-events-none select-none absolute -top-2 -right-1.5 h-6 w-7 drop-shadow-xs z-20"
      >
        <path
          d="M18 3 L20.5 9.5 L27 12 L20.5 14.5 L18 21 L15.5 14.5 L9 12 L15.5 9.5 Z"
          fill="#F59E0B"
        />
        <circle cx="29" cy="6" r="2" fill="#FB923C" />
        <circle cx="8" cy="21" r="1.6" fill="#D97706" />
      </svg>
    );
  }

  if (style === "ribbon") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 44 26"
        className="pointer-events-none select-none absolute -top-2.5 -right-1.5 h-6 w-9 drop-shadow-xs z-20"
      >
        <path d="M4 18 Q16 11, 28 16 T42 13" fill="none" stroke="#2563EB" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M4 21 Q16 14, 28 19 T42 16" fill="none" stroke="#DC2626" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="24" cy="10" r="4.2" fill="#FACC15" stroke="#B45309" strokeWidth="0.7" />
        <circle cx="14" cy="8" r="1.4" fill="#FACC15" />
        <circle cx="34" cy="7.5" r="1.4" fill="#FACC15" />
      </svg>
    );
  }

  if (style === "moon") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 38 28"
        className="pointer-events-none select-none absolute -top-2.5 -right-1.5 h-6 w-8 drop-shadow-xs z-20"
      >
        <path d="M23 5 A9 9 0 1 0 30 19 A7 7 0 1 1 23 5 Z" fill="#F97316" />
        <circle cx="11" cy="9" r="1.6" fill="#A855F7" />
        <circle cx="31" cy="9" r="1.3" fill="#FDBA74" />
      </svg>
    );
  }

  if (style === "heart") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 32 28"
        className="pointer-events-none select-none absolute -top-2.5 -right-1.5 h-6 w-7 rotate-12 drop-shadow-xs z-20"
      >
        <path
          d="M16 24 C8 18.5, 5 14, 5 9.8 A5.5 5.5 0 0 1 16 8 A5.5 5.5 0 0 1 27 9.8 C27 14, 24 18.5, 16 24 Z"
          fill="#E11D48"
          stroke="#FFE4E6"
          strokeWidth="1"
        />
      </svg>
    );
  }

  if (style === "lantern") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 28 32"
        className="pointer-events-none select-none absolute -top-3 -right-1.5 h-7 w-6 drop-shadow-xs z-20"
      >
        <rect x="10" y="3" width="8" height="2.6" rx="1" fill="#FACC15" />
        <ellipse cx="14" cy="13.5" rx="8.5" ry="8" fill="#DC2626" stroke="#FACC15" strokeWidth="1" />
        <rect x="10.5" y="21" width="7" height="2.4" rx="1" fill="#FACC15" />
        <line x1="14" y1="23.5" x2="14" y2="29" stroke="#FACC15" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (style === "firework") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 32 28"
        className="pointer-events-none select-none absolute -top-2.5 -right-1.5 h-6 w-7 drop-shadow-xs z-20"
      >
        <path
          d="M16 3 L18.2 10.8 L26 13 L18.2 15.2 L16 23 L13.8 15.2 L6 13 L13.8 10.8 Z"
          fill="#FACC15"
          stroke="#F59E0B"
          strokeWidth="0.8"
        />
        <circle cx="25" cy="6" r="1.8" fill="#38BDF8" />
        <circle cx="7" cy="21" r="1.5" fill="#F472B6" />
      </svg>
    );
  }

  // flower
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 28 28"
      className="pointer-events-none select-none absolute -top-2.5 -right-1.5 h-6 w-6 drop-shadow-xs z-20"
    >
      <circle cx="14" cy="7" r="4.2" fill="#F472B6" />
      <circle cx="20.5" cy="11.8" r="4.2" fill="#FB7185" />
      <circle cx="18" cy="19.5" r="4.2" fill="#F472B6" />
      <circle cx="10" cy="19.5" r="4.2" fill="#FB7185" />
      <circle cx="7.5" cy="11.8" r="4.2" fill="#F472B6" />
      <circle cx="14" cy="14" r="3.4" fill="#FACC15" />
    </svg>
  );
}

/**
 * Ultra-subtle repeating inline SVG wallpaper for the messaging thread viewport.
 * Low opacity keeps message bubbles and timestamps crisp and WCAG readable.
 */
export function SeasonalChatWallpaper({
  config,
  palette,
}: {
  config?: ResolvedMotifConfig | null;
  palette?: PresetPaletteKey | null;
}) {
  const resolved = config ?? (palette ? resolveMotifConfig(palette, palette, null) : null);
  const pattern: PatternStyle = resolved?.messaging.enabled ? resolved.messaging.pattern : "none";
  const rawId = React.useId();

  if (pattern === "none") return null;

  const patternId = `season-chat-${pattern}-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 z-0 h-full w-full text-primary opacity-[0.045] dark:opacity-[0.065]"
    >
      <defs>
        <pattern id={patternId} width="84" height="84" patternUnits="userSpaceOnUse">
          {pattern === "snow" && (
            <g stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round">
              <g transform="translate(22 22)">
                <line x1="-8" y1="0" x2="8" y2="0" />
                <line x1="-4" y1="-7" x2="4" y2="7" />
                <line x1="-4" y1="7" x2="4" y2="-7" />
              </g>
              <g transform="translate(64 60)">
                <line x1="-5" y1="0" x2="5" y2="0" />
                <line x1="0" y1="-5" x2="0" y2="5" />
                <circle cx="0" cy="0" r="1.2" fill="currentColor" stroke="none" />
              </g>
              <circle cx="64" cy="20" r="1.6" fill="currentColor" stroke="none" />
              <circle cx="20" cy="64" r="1.4" fill="currentColor" stroke="none" />
            </g>
          )}

          {pattern === "confetti" && (
            <g fill="currentColor">
              <polygon points="24,14 34,19 24,24 14,19" />
              <rect x="19" y="22" width="10" height="4" rx="1" />
              <path d="M64 52 L66 57 L71 59 L66 61 L64 66 L62 61 L57 59 L62 57 Z" />
              <rect x="62" y="18" width="6" height="3" rx="1" transform="rotate(-24 65 19)" />
              <rect x="18" y="60" width="6" height="3" rx="1" transform="rotate(28 21 61)" />
            </g>
          )}

          {pattern === "dots" && (
            <g stroke="currentColor" strokeWidth="1.3" fill="none">
              <circle cx="24" cy="24" r="7" strokeDasharray="3 2.5" />
              <circle cx="24" cy="24" r="3" />
              <path
                d="M64 54 L65.8 59 L70.5 60.8 L65.8 62.6 L64 67.5 L62.2 62.6 L57.5 60.8 L62.2 59 Z"
                fill="currentColor"
                stroke="none"
              />
              <circle cx="66" cy="20" r="1.8" fill="currentColor" stroke="none" />
              <circle cx="20" cy="66" r="1.5" fill="currentColor" stroke="none" />
            </g>
          )}

          {pattern === "stars" && (
            <g fill="currentColor" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
              <circle cx="24" cy="24" r="4" stroke="none" />
              <line x1="24" y1="15" x2="24" y2="18" />
              <line x1="24" y1="30" x2="24" y2="33" />
              <line x1="15" y1="24" x2="18" y2="24" />
              <line x1="30" y1="24" x2="33" y2="24" />
              <polygon
                points="64,53 66,58 71,58 67,61 68.5,66 64,63 59.5,66 61,61 57,58 62,58"
                stroke="none"
              />
              <circle cx="64" cy="20" r="1.6" stroke="none" />
            </g>
          )}

          {pattern === "bats" && (
            <g fill="currentColor">
              <path d="M25 14 A8 8 0 1 0 32 26 A6.2 6.2 0 1 1 25 14 Z" />
              <path d="M64 58 Q69 53 74 58 Q69 61 64 62 Q59 61 54 58 Q59 53 64 58 Z" />
              <circle cx="65" cy="20" r="1.6" />
              <circle cx="22" cy="64" r="1.4" />
            </g>
          )}

          {pattern === "hearts" && (
            <g fill="currentColor">
              <path d="M24 30 C18 25, 16 22, 16 19 A4 4 0 0 1 24 18 A4 4 0 0 1 32 19 C32 22, 30 25, 24 30 Z" />
              <path d="M64 66 C60 63, 58.5 60.5, 58.5 58.5 A2.8 2.8 0 0 1 64 58 A2.8 2.8 0 0 1 69.5 58.5 C69.5 60.5, 68 63, 64 66 Z" />
              <circle cx="66" cy="22" r="1.6" />
            </g>
          )}

          {pattern === "petals" && (
            <g fill="currentColor">
              <path d="M24 15 Q31 22 24 31 Q17 22 24 15 Z" transform="rotate(-20 24 23)" />
              <path d="M64 53 Q70 59 64 67 Q58 59 64 53 Z" transform="rotate(24 64 60)" />
              <circle cx="64" cy="20" r="1.6" />
              <circle cx="20" cy="64" r="1.4" />
            </g>
          )}

          {pattern === "lanterns" && (
            <g fill="currentColor" stroke="currentColor" strokeWidth="1.2">
              <ellipse cx="24" cy="23" rx="6" ry="7.5" fill="none" />
              <line x1="24" y1="31" x2="24" y2="36" />
              <ellipse cx="64" cy="60" rx="5" ry="6.2" fill="none" />
              <line x1="64" y1="66.5" x2="64" y2="71" />
              <circle cx="64" cy="20" r="1.6" stroke="none" />
            </g>
          )}

          {pattern === "waves" && (
            <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
              <path d="M6 24 Q22 16, 42 24 T78 24" />
              <path d="M6 62 Q22 54, 42 62 T78 62" />
            </g>
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

/**
 * Tiny seasonal ornament perched on the messaging EmptyState icon tile.
 */
export function SeasonalEmptyChatBadge({
  config,
  palette,
}: {
  config?: ResolvedMotifConfig | null;
  palette?: PresetPaletteKey | null;
}) {
  const resolved = config ?? (palette ? resolveMotifConfig(palette, palette, null) : null);
  if (!resolved || !resolved.messaging.enabled) return null;

  const pattern = resolved.messaging.pattern;
  const uploadUrl =
    resolved.logo.accessory === "upload" ? formatMotifAssetUrl(resolved.logo.assetId) : null;
  const emoji =
    resolved.logo.accessory === "emoji"
      ? resolved.logo.emoji
      : resolved.background.shape === "emoji"
      ? resolved.background.emojis[0]
      : null;

  if (pattern === "none" && !uploadUrl && !emoji) return null;

  return (
    <span
      aria-hidden="true"
      className="pointer-events-none select-none absolute -top-2 -right-2 inline-flex h-6 w-6 items-center justify-center rounded-full border border-primary/25 bg-background shadow-xs text-primary"
    >
      {uploadUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={uploadUrl} alt="" className="h-4 w-4 object-contain" />
      ) : emoji ? (
        <span className="text-xs leading-none">{emoji}</span>
      ) : pattern === "snow" ? (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <line x1="10" y1="3" x2="10" y2="17" />
          <line x1="4" y1="6.5" x2="16" y2="13.5" />
          <line x1="4" y1="13.5" x2="16" y2="6.5" />
        </svg>
      ) : pattern === "confetti" ? (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
          <polygon points="10,4 18,8 10,12 2,8" />
          <path d="M6 10.5 V14 C6 15.2, 14 15.2, 14 14 V10.5" />
        </svg>
      ) : pattern === "hearts" ? (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
          <path d="M10 16.5 C5 13, 3 10, 3 7.3 A3.7 3.7 0 0 1 10 6.2 A3.7 3.7 0 0 1 17 7.3 C17 10, 15 13, 10 16.5 Z" />
        </svg>
      ) : pattern === "lanterns" ? (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
          <ellipse cx="10" cy="9.5" rx="5" ry="5.5" />
          <line x1="10" y1="15" x2="10" y2="18" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      ) : pattern === "petals" ? (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
          <path d="M10 3 Q16 9 10 17 Q4 9 10 3 Z" />
        </svg>
      ) : pattern === "stars" ? (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
          <polygon points="10,2.5 12.2,7.4 17.5,7.9 13.5,11.4 14.7,16.6 10,13.8 5.3,16.6 6.5,11.4 2.5,7.9 7.8,7.4" />
        </svg>
      ) : pattern === "bats" ? (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
          <path d="M12.5 3.5 A6.5 6.5 0 1 0 16.5 14.5 A5 5 0 1 1 12.5 3.5 Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor">
          <path d="M10 3 L12 8 L17 10 L12 12 L10 17 L8 12 L3 10 L8 8 Z" />
        </svg>
      )}
    </span>
  );
}
