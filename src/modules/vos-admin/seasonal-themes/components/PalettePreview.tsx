// src/modules/vos-admin/seasonal-themes/components/PalettePreview.tsx
"use client";

import * as React from "react";
import {
  PALETTE_LABELS,
  PALETTE_SWATCHES,
  isPresetPaletteKey,
} from "@/modules/public/site-season/palettes";

export function PalettePreview({
  paletteKey,
  compact = false,
  customColors,
}: {
  paletteKey: string;
  compact?: boolean;
  customColors?: {
    primary?: string | null;
    via?: string | null;
    to?: string | null;
  };
}) {
  if (paletteKey === "custom") {
    const primary = customColors?.primary || "#2563eb";
    const via = customColors?.via || "#0ea5e9";
    const to = customColors?.to || "#6366f1";
    const label = PALETTE_LABELS.custom;

    return (
      <div
        className="inline-flex items-center gap-2 min-w-0"
        title={`Custom colors: ${primary}, ${via}, ${to}`}
      >
        <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
          <span
            className="h-4 w-4 rounded-full border border-background shadow-2xs"
            style={{ backgroundColor: primary }}
          />
          <span
            className="h-4 w-4 rounded-full border border-background shadow-2xs"
            style={{ backgroundColor: via }}
          />
          <span
            className="h-4 w-4 rounded-full border border-background shadow-2xs"
            style={{ backgroundColor: to }}
          />
        </span>
        <span className="text-xs font-medium text-foreground truncate">
          {compact ? "custom" : label}
        </span>
      </div>
    );
  }

  if (!isPresetPaletteKey(paletteKey)) {
    return (
      <span className="text-xs text-muted-foreground font-mono">
        {paletteKey} (unknown)
      </span>
    );
  }

  const swatch = PALETTE_SWATCHES[paletteKey];
  const label = PALETTE_LABELS[paletteKey];

  return (
    <div
      className="inline-flex items-center gap-2 min-w-0"
      title={`Palette: ${label}`}
    >
      <span className="inline-flex items-center -space-x-1 shrink-0" aria-hidden="true">
        <span
          className="h-4 w-4 rounded-full border border-background shadow-2xs"
          style={{ backgroundColor: swatch.primary }}
          title="Primary (light)"
        />
        <span
          className="h-4 w-4 rounded-full border border-background shadow-2xs"
          style={{ backgroundColor: swatch.via }}
          title="Highlight accent 1"
        />
        <span
          className="h-4 w-4 rounded-full border border-background shadow-2xs"
          style={{ backgroundColor: swatch.to }}
          title="Highlight accent 2"
        />
      </span>
      <span className="text-xs font-medium text-foreground truncate">
        {compact ? paletteKey : label}
      </span>
    </div>
  );
}
