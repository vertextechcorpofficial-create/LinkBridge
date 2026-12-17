// src/components/public/SeasonBanner.tsx
"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, X } from "lucide-react";
import type { PresetPaletteKey } from "@/modules/public/site-season/palettes";
import {
  resolveMotifConfig,
  type PatternStyle,
} from "@/modules/public/site-season/motif-config";
import type { SeasonBannerContent } from "@/modules/public/site-season/types";
import { useThemeSettings } from "@/components/theme/useThemeSettings";

const AUTH_PREFIXES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/student-register",
  "/school-register",
  "/auth",
  "/cancelled",
];

const DISMISS_EVENT = "lb_season_banner_dismiss_changed";

function storageKey(dismissKey: string): string {
  return `lb_season_banner_dismissed:${dismissKey}`;
}

function subscribeDismiss(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(DISMISS_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(DISMISS_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function readDismissed(dismissKey: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.sessionStorage.getItem(storageKey(dismissKey)) === "1";
  } catch {
    return false;
  }
}

function writeDismissed(dismissKey: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(storageKey(dismissKey), "1");
    window.dispatchEvent(new Event(DISMISS_EVENT));
  } catch {
    /* ignore storage blocked */
  }
}

function BannerMotifTexture({ pattern }: { pattern: PatternStyle }) {
  const rawId = React.useId();
  if (pattern === "none") return null;
  const patternId = `banner-motif-${pattern}-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 h-full w-full text-primary-foreground opacity-[0.12]"
    >
      <defs>
        <pattern id={patternId} width="96" height="40" patternUnits="userSpaceOnUse">
          {pattern === "snow" && (
            <g stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round">
              <g transform="translate(18 14)">
                <line x1="-5" y1="0" x2="5" y2="0" />
                <line x1="-2.5" y1="-4.3" x2="2.5" y2="4.3" />
                <line x1="-2.5" y1="4.3" x2="2.5" y2="-4.3" />
              </g>
              <circle cx="62" cy="26" r="1.4" fill="currentColor" stroke="none" />
              <circle cx="82" cy="12" r="1.1" fill="currentColor" stroke="none" />
            </g>
          )}
          {pattern === "confetti" && (
            <g fill="currentColor">
              <path d="M20 8 L21.6 12 L25.5 13.6 L21.6 15.2 L20 19 L18.4 15.2 L14.5 13.6 L18.4 12 Z" />
              <rect x="64" y="22" width="5" height="2.4" rx="0.8" transform="rotate(-22 66 23)" />
              <circle cx="82" cy="12" r="1.3" />
            </g>
          )}
          {pattern === "dots" && (
            <g fill="currentColor">
              <path d="M22 10 L23.5 14 L27.5 15.5 L23.5 17 L22 21 L20.5 17 L16.5 15.5 L20.5 14 Z" />
              <circle cx="68" cy="24" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.1" strokeDasharray="2.5 2" />
            </g>
          )}
          {pattern === "stars" && (
            <g fill="currentColor">
              <polygon points="22,8 23.6,12 28,12.3 24.7,15 25.7,19.2 22,17 18.3,19.2 19.3,15 16,12.3 20.4,12" />
              <circle cx="68" cy="24" r="1.6" />
              <circle cx="80" cy="12" r="1.2" />
            </g>
          )}
          {pattern === "bats" && (
            <g fill="currentColor">
              <path d="M22 8 A6 6 0 1 0 27 17 A4.6 4.6 0 1 1 22 8 Z" />
              <path d="M68 24 Q72 20 76 24 Q72 26 68 27 Q64 26 60 24 Q64 20 68 24 Z" />
            </g>
          )}
          {pattern === "hearts" && (
            <g fill="currentColor">
              <path d="M22 19 C17 15.5, 15.5 13, 15.5 11 A3.2 3.2 0 0 1 22 10.3 A3.2 3.2 0 0 1 28.5 11 C28.5 13, 27 15.5, 22 19 Z" />
              <circle cx="68" cy="24" r="1.6" />
              <circle cx="82" cy="12" r="1.2" />
            </g>
          )}
          {pattern === "petals" && (
            <g fill="currentColor">
              <path d="M22 8 Q27 14 22 20 Q17 14 22 8 Z" transform="rotate(-24 22 14)" />
              <path d="M68 20 Q72 24 68 30 Q64 24 68 20 Z" transform="rotate(20 68 25)" />
              <circle cx="84" cy="12" r="1.2" />
            </g>
          )}
          {pattern === "lanterns" && (
            <g fill="none" stroke="currentColor" strokeWidth="1.2">
              <ellipse cx="22" cy="14" rx="4.5" ry="5.5" />
              <line x1="22" y1="20" x2="22" y2="24" />
              <circle cx="68" cy="24" r="1.5" fill="currentColor" stroke="none" />
              <circle cx="82" cy="12" r="1.2" fill="currentColor" stroke="none" />
            </g>
          )}
          {pattern === "waves" && (
            <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
              <path d="M4 18 Q26 10, 48 18 T92 18" />
              <path d="M4 28 Q26 20, 48 28 T92 28" opacity="0.6" />
            </g>
          )}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

/**
 * Slim solid-primary announcement bar, also reused inside the Admin SeasonFormModal
 * so admins see an accurate live preview (with real-time palette & custom color updates).
 */
export function SeasonBannerCard({
  badge,
  text,
  ctaLabel,
  href,
  endDateLabel,
  dismissible = true,
  preview = false,
  motif = null,
  pattern = null,
  showDecor = false,
  style,
  onDismiss,
}: {
  badge?: string | null;
  text: string;
  ctaLabel: string;
  href: string;
  endDateLabel?: string | null;
  dismissible?: boolean;
  preview?: boolean;
  motif?: PresetPaletteKey | null;
  pattern?: PatternStyle | null;
  showDecor?: boolean;
  style?: React.CSSProperties;
  onDismiss?: () => void;
}) {
  const effectivePattern: PatternStyle | null =
    pattern ?? (motif ? resolveMotifConfig(motif, motif, null)?.banner.pattern ?? null : null);

  return (
    <div
      role="region"
      aria-label="Seasonal announcement"
      style={style}
      className={`relative w-full overflow-hidden bg-primary text-primary-foreground shadow-xs wrap-anywhere ${
        preview ? "rounded-lg" : "border-b border-primary-foreground/15"
      }`}
    >
      {showDecor && effectivePattern && effectivePattern !== "none" && (
        <BannerMotifTexture pattern={effectivePattern} />
      )}

      <div className="relative z-10 mx-auto flex max-w-7xl items-center justify-center gap-x-2.5 gap-y-1 px-10 py-2 text-center text-xs sm:text-[13px] min-h-[38px] flex-wrap">
        {badge && (
          <span className="inline-flex items-center rounded-full bg-primary-foreground/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide shrink-0">
            {badge}
          </span>
        )}

        <span className="font-medium leading-snug">{text}</span>

        {endDateLabel && (
          <span className="hidden sm:inline-flex items-center rounded-full bg-primary-foreground/12 px-2 py-0.5 text-[11px] opacity-90 shrink-0">
            {endDateLabel}
          </span>
        )}

        {preview ? (
          <span className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 shrink-0">
            {ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        ) : (
          <Link
            href={href}
            prefetch={false}
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 transition-opacity hover:opacity-85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground/60 rounded-sm shrink-0"
          >
            {ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>

      {dismissible && (
        <button
          type="button"
          onClick={onDismiss}
          disabled={preview}
          aria-label="Dismiss announcement"
          title="Dismiss for this session"
          className="absolute right-2.5 top-1/2 z-10 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-full text-primary-foreground/80 transition-colors hover:bg-primary-foreground/15 hover:text-primary-foreground disabled:opacity-60 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}

      {showDecor && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-primary via-[var(--season-via)] to-[var(--season-to)] opacity-90"
        />
      )}
    </div>
  );
}

export function SeasonBanner({ banner }: { banner: SeasonBannerContent | null }) {
  const pathname = usePathname();
  const { activeSeasonMotif, activeMotifConfig, showSeasonalDecor } = useThemeSettings();
  const dismissKey = banner?.dismissKey ?? "";

  const isDismissed = React.useSyncExternalStore(
    subscribeDismiss,
    () => (dismissKey ? readDismissed(dismissKey) : false),
    () => false
  );

  if (!banner) return null;
  if (banner.dismissible && isDismissed) return null;

  const isHome = pathname === "/";
  if (banner.scope === "home" && !isHome) return null;
  if (
    banner.scope === "public" &&
    AUTH_PREFIXES.some((prefix) => pathname === prefix || pathname?.startsWith(`${prefix}/`))
  ) {
    return null;
  }

  const bannerDecorOn = Boolean(
    showSeasonalDecor && (activeMotifConfig ? activeMotifConfig.banner.enabled : true)
  );
  const bannerPattern = bannerDecorOn ? activeMotifConfig?.banner.pattern ?? null : null;

  return (
    <div className="-mt-6 relative z-20">
      <SeasonBannerCard
        badge={banner.badge}
        text={banner.text}
        ctaLabel={banner.ctaLabel}
        href={banner.href}
        endDateLabel={banner.endDateLabel}
        dismissible={banner.dismissible}
        motif={bannerDecorOn ? activeSeasonMotif : null}
        pattern={bannerPattern}
        showDecor={bannerDecorOn}
        onDismiss={() => writeDismissed(banner.dismissKey)}
      />
    </div>
  );
}
