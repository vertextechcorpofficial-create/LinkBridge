// src/components/theme/useThemeSettings.ts
"use client";

import * as React from "react";
import type { ThemeSettings } from "./theme-settings";

import type { PaletteKey, PresetPaletteKey } from "@/modules/public/site-season/palettes";
import type { ResolvedMotifConfig } from "@/modules/public/site-season/motif-config";

type Ctx = {
    settings: ThemeSettings;
    setSettings: (next: ThemeSettings) => void;
    updateSettings: (patch: Partial<ThemeSettings>) => void;
    resetSettings: () => void;
    activeSeasonKey: string | null;
    activeSeasonPalette: PaletteKey | null;
    activeSeasonMotif: PresetPaletteKey | null;
    activeMotifConfig: ResolvedMotifConfig | null;
    seasonColorSignature: string | null;
    showSeasonalColors: boolean;
    showSeasonalDecor: boolean;
};

const ThemeSettingsContext = React.createContext<Ctx | null>(null);

export function ThemeSettingsProviderContext({
                                                 value,
                                                 children,
                                             }: {
    value: Ctx;
    children: React.ReactNode;
}) {
    return <ThemeSettingsContext.Provider value={value}>{children}</ThemeSettingsContext.Provider>;
}

export function useThemeSettings() {
    const ctx = React.useContext(ThemeSettingsContext);
    if (!ctx) throw new Error("useThemeSettings must be used within ThemeSettingsProvider");
    return ctx;
}
