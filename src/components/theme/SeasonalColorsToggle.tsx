// src/components/theme/SeasonalColorsToggle.tsx
"use client";

import * as React from "react";
import { Info } from "lucide-react";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useThemeSettings } from "./useThemeSettings";

type SeasonalMode = "full" | "colors" | "off";

export function SeasonalColorsToggle({ id = "seasonal-colors-toggle" }: { id?: string }) {
    const { settings, updateSettings } = useThemeSettings();
    const isCustomAccent = settings.accent !== "blue";

    const mode: SeasonalMode = !settings.seasonalColors
        ? "off"
        : settings.seasonalDecor
        ? "full"
        : "colors";

    const handleModeChange = (next: string) => {
        if (!next) return;
        if (next === "full") {
            updateSettings({ seasonalColors: true, seasonalDecor: true });
        } else if (next === "colors") {
            updateSettings({ seasonalColors: true, seasonalDecor: false });
        } else {
            updateSettings({ seasonalColors: false, seasonalDecor: false });
        }
    };

    return (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border bg-card/60 p-3">
            <div className="grid gap-1 min-w-0">
                <div className="flex items-center gap-1.5">
                    <Label htmlFor={id}>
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
                            Choose Full theme (colors + particles &amp; stickers), Colors only, or Off.
                        </TooltipContent>
                    </Tooltip>
                </div>
                <p className="text-xs text-muted-foreground">
                    {isCustomAccent
                        ? "Seasonal colors apply only when using the default Blue accent. Decorations follow your selection."
                        : "Use holiday and event colors, backgrounds, and visual decorations when available."}
                </p>
            </div>

            <ToggleGroup
                id={id}
                type="single"
                size="sm"
                variant="outline"
                value={mode}
                onValueChange={handleModeChange}
                aria-label="Seasonal theme mode"
                className="shrink-0 justify-start"
            >
                <ToggleGroupItem value="full" className="text-xs px-2.5">
                    Full
                </ToggleGroupItem>
                <ToggleGroupItem value="colors" className="text-xs px-2.5">
                    Colors only
                </ToggleGroupItem>
                <ToggleGroupItem value="off" className="text-xs px-2.5">
                    Off
                </ToggleGroupItem>
            </ToggleGroup>
        </div>
    );
}
