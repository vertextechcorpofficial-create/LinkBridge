// src/components/theme/ThemeSettingsProvider.tsx
"use client";

import * as React from "react";
import { useTheme } from "next-themes";

import {
    DEFAULT_THEME_SETTINGS,
    getThemeSettingsSnapshot,
    saveSettingsToStorage,
    subscribeThemeSettings,
    accentTripletsForMode,
    type ThemeSettings,
} from "./theme-settings";
import {
    isPaletteKey,
    isPresetPaletteKey,
    type PaletteKey,
    type PresetPaletteKey,
} from "@/modules/public/site-season/palettes";
import type { ResolvedMotifConfig } from "@/modules/public/site-season/motif-config";
import { ThemeSettingsProviderContext } from "./useThemeSettings";

function applyDensityClass(density: ThemeSettings["density"]) {
    const root = document.documentElement;
    root.classList.remove("density-compact", "density-comfortable");
    root.classList.add(density === "compact" ? "density-compact" : "density-comfortable");
}

function applyRadius(radiusRem: number) {
    const root = document.documentElement;
    root.style.setProperty("--radius", `${radiusRem}rem`);
}

const ACCENT_INLINE_PROPS = [
    "--primary",
    "--primary-foreground",
    "--ring",
    "--sidebar-primary",
    "--sidebar-primary-foreground",
    "--sidebar-ring",
] as const;

function clearAccent() {
    const root = document.documentElement;
    for (const prop of ACCENT_INLINE_PROPS) {
        root.style.removeProperty(prop);
    }
}

function applyAccent(accent: ThemeSettings["accent"], isDark: boolean) {
    const root = document.documentElement;
    const { primary, ring } = accentTripletsForMode(accent, isDark);

    // Override theme tokens at runtime (safe subset)
    root.style.setProperty("--primary", primary);
    root.style.setProperty("--ring", ring);

    // Ensure primary foreground is readable for blue (white text)
    root.style.setProperty("--primary-foreground", "0 0% 100%");

    // Sidebar should match primary accent for coherence
    root.style.setProperty("--sidebar-primary", primary);
    root.style.setProperty("--sidebar-ring", ring);
    root.style.setProperty("--sidebar-primary-foreground", "0 0% 100%");
}

const SERVER_SNAPSHOT = () => DEFAULT_THEME_SETTINGS;

export default function ThemeSettingsProvider({
    children,
    seasonKey = null,
    seasonId = null,
    seasonMotif = null,
    seasonMotifConfig = null,
    seasonDecorEnabled = false,
    seasonColorSignature = null,
}: {
    children: React.ReactNode;
    seasonKey?: string | null;
    seasonId?: string | null;
    seasonMotif?: string | null;
    seasonMotifConfig?: ResolvedMotifConfig | null;
    seasonDecorEnabled?: boolean;
    seasonColorSignature?: string | null;
}) {
    const { theme, systemTheme } = useTheme();
    const settings = React.useSyncExternalStore(
        subscribeThemeSettings,
        getThemeSettingsSnapshot,
        SERVER_SNAPSHOT
    );

    const resolvedTheme = theme === "system" ? systemTheme : theme;
    const isDark = resolvedTheme === "dark";
    const activeSeasonPalette: PaletteKey | null = isPaletteKey(seasonId) ? seasonId : null;
    const activeSeasonMotif: PresetPaletteKey | null = isPresetPaletteKey(seasonMotif)
        ? seasonMotif
        : isPresetPaletteKey(seasonId)
        ? seasonId
        : null;
    const showSeasonalColors = Boolean(
        activeSeasonPalette && settings.seasonalColors && settings.accent === "blue"
    );
    const showSeasonalDecor = Boolean(
        activeSeasonPalette &&
            seasonDecorEnabled &&
            settings.seasonalColors &&
            settings.seasonalDecor
    );

    React.useEffect(() => {
        // Keep <html> attributes in sync on client router.refresh() (Next.js App Router does not
        // always remove stale attributes on <html> during soft refreshes).
        if (showSeasonalColors && activeSeasonPalette) {
            document.documentElement.setAttribute("data-palette", activeSeasonPalette);
        } else {
            document.documentElement.removeAttribute("data-palette");
        }

        // Apply immediately
        applyDensityClass(settings.density);
        applyRadius(settings.radiusRem);

        // Seasonal palette applies only for users on the default Blue accent with the toggle on.
        // Removing inline properties lets :root[data-palette] / .dark[data-palette] take over cleanly.
        if (showSeasonalColors) {
            clearAccent();
        } else {
            applyAccent(settings.accent, isDark);
        }

        // Sync the global decor gate so pure-CSS seasonal element rules in seasons.css
        // respond immediately to the user's "Seasonal theme" mode without re-rendering primitives.
        if (showSeasonalDecor) {
            document.documentElement.setAttribute("data-season-decor", "on");
        } else {
            document.documentElement.removeAttribute("data-season-decor");
        }
    }, [settings, isDark, activeSeasonPalette, showSeasonalColors, showSeasonalDecor]);

    const setSettings = React.useCallback((next: ThemeSettings) => {
        saveSettingsToStorage(next);
    }, []);

    const updateSettings = React.useCallback((patch: Partial<ThemeSettings>) => {
        const current = getThemeSettingsSnapshot();
        saveSettingsToStorage({ ...current, ...patch });
    }, []);

    const resetSettings = React.useCallback(() => {
        saveSettingsToStorage(DEFAULT_THEME_SETTINGS);
    }, []);

    const ctxValue = React.useMemo(
        () => ({
            settings,
            setSettings,
            updateSettings,
            resetSettings,
            activeSeasonKey: seasonKey,
            activeSeasonPalette,
            activeSeasonMotif,
            activeMotifConfig: seasonMotifConfig,
            seasonColorSignature,
            showSeasonalColors,
            showSeasonalDecor,
        }),
        [
            settings,
            setSettings,
            updateSettings,
            resetSettings,
            seasonKey,
            activeSeasonPalette,
            activeSeasonMotif,
            seasonMotifConfig,
            seasonColorSignature,
            showSeasonalColors,
            showSeasonalDecor,
        ]
    );

    return <ThemeSettingsProviderContext value={ctxValue}>{children}</ThemeSettingsProviderContext>;
}
