// src/components/theme/SeasonalColorsToggle.tsx
"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useThemeSettings } from "./useThemeSettings";

export function SeasonalColorsToggle({ id = "seasonal-colors-toggle" }: { id?: string }) {
    const { settings, updateSettings } = useThemeSettings();
    const isCustomAccent = settings.accent !== "blue";

    return (
        <div className="flex items-start justify-between gap-4 rounded-lg border bg-card/60 p-3">
            <div className="grid gap-1">
                <div className="flex items-center gap-1.5">
                    <Label htmlFor={id} className="cursor-pointer">
                        Seasonal theme
                    </Label>
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <button
                                type="button"
                                aria-label="About seasonal theme"
                                className="inline-flex text-muted-foreground hover:text-foreground transition-colors"
                            >
                                <Info className="h-3.5 w-3.5" />
                            </button>
                        </TooltipTrigger>
                        <TooltipContent>
                            Use holiday and event colors, backgrounds, and visual decorations when available.
                        </TooltipContent>
                    </Tooltip>
                </div>
                <p className="text-xs text-muted-foreground">
                    {isCustomAccent
                        ? "Shows event backgrounds and decorations. Seasonal colors apply only when using the default Blue accent."
                        : "Use holiday and event colors, backgrounds, and visual decorations when available."}
                </p>
            </div>

            <Switch
                id={id}
                checked={settings.seasonalColors}
                onCheckedChange={(checked) => updateSettings({ seasonalColors: checked })}
                aria-label="Seasonal theme"
            />
        </div>
    );
}
