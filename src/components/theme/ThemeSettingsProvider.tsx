/* eslint-disable react-hooks/set-state-in-effect */
// src/components/theme/ThemeSettingsProvider.tsx
"use client";

import * as React from "react";
import { useTheme } from "next-themes";

import {
    DEFAULT_THEME_SETTINGS,
    loadSettingsFromStorage,
    saveSettingsToStorage,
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

export default function ThemeSettingsProvider({
    children,
    seasonId = null,
    seasonMotif = null,
    seasonMotifConfig = null,
    seasonDecorEnabled = false,
}: {
    children: React.ReactNode;
    seasonId?: string | null;
    seasonMotif?: string | null;
    seasonMotifConfig?: ResolvedMotifConfig | null;
    seasonDecorEnabled?: boolean;
}) {
    const { theme, systemTheme } = useTheme();
    const [mounted, setMounted] = React.useState(false);

    const [settings, setSettings] = React.useState<ThemeSettings>(DEFAULT_THEME_SETTINGS);

    React.useEffect(() => {
        setMounted(true);
        setSettings(loadSettingsFromStorage());
    }, []);

    const resolvedTheme = theme === "system" ? systemTheme : theme;
    const isDark = resolvedTheme === "dark";
    const activeSeasonPalette: PaletteKey | null = isPaletteKey(seasonId) ? seasonId : null;
    const activeSeasonMotif: PresetPaletteKey | null = isPresetPaletteKey(seasonMotif)
        ? seasonMotif
        : isPresetPaletteKey(seasonId)
        ? seasonId
        : null;
    const showSeasonalDecor = Boolean(
        activeSeasonPalette && seasonDecorEnabled && settings.seasonalColors
    );

    React.useEffect(() => {
        if (!mounted) return;

        // Keep <html> attributes in sync on client router.refresh() (Next.js App Router does not
        // always remove stale attributes on <html> during soft refreshes).
        if (activeSeasonPalette) {
            document.documentElement.setAttribute("data-palette", activeSeasonPalette);
        } else {
            document.documentElement.removeAttribute("data-palette");
        }

        // Apply immediately
        applyDensityClass(settings.density);
        applyRadius(settings.radiusRem);

        // Seasonal palette applies only for users on the default Blue accent with the toggle on.
        // Removing inline properties lets :root[data-palette] / .dark[data-palette] take over cleanly.
        if (activeSeasonPalette && settings.seasonalColors && settings.accent === "blue") {
            clearAccent();
        } else {
            applyAccent(settings.accent, isDark);
        }

        // Sync the global decor gate so pure-CSS seasonal element rules in seasons.css
        // respond immediately to the user's "Seasonal theme" toggle without re-rendering primitives.
        if (showSeasonalDecor) {
            document.documentElement.setAttribute("data-season-decor", "on");
        } else {
            document.documentElement.removeAttribute("data-season-decor");
        }

        // Persist
        saveSettingsToStorage(settings);
    }, [mounted, settings, isDark, activeSeasonPalette, showSeasonalDecor]);

    const updateSettings = React.useCallback(
        (patch: Partial<ThemeSettings>) => {
            setSettings((prev) => ({ ...prev, ...patch }));
        },
        []
    );

    const resetSettings = React.useCallback(() => {
        setSettings(DEFAULT_THEME_SETTINGS);
    }, []);

    const ctxValue = React.useMemo(
        () => ({
            settings,
            setSettings,
            updateSettings,
            resetSettings,
            activeSeasonPalette,
            activeSeasonMotif,
            activeMotifConfig: seasonMotifConfig,
            showSeasonalDecor,
        }),
        [
            settings,
            updateSettings,
            resetSettings,
            activeSeasonPalette,
            activeSeasonMotif,
            seasonMotifConfig,
            showSeasonalDecor,
        ]
    );

    return <ThemeSettingsProviderContext value={ctxValue}>{children}</ThemeSettingsProviderContext>;
}
