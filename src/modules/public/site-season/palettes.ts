// src/modules/public/site-season/palettes.ts
// Single source of truth for season palette keys and visual motifs.
// Every key in PRESET_PALETTE_KEYS MUST have a light and dark block in src/styles/seasons.css.

export const PRESET_PALETTE_KEYS = [
  "christmas",
  "graduation",
  "labor",
  "independence",
  "halloween",
  "valentines",
  "lunar",
  "newyear",
  "summer",
] as const;

export type PresetPaletteKey = (typeof PRESET_PALETTE_KEYS)[number];

export const PALETTE_KEYS = [...PRESET_PALETTE_KEYS, "custom"] as const;

export type PaletteKey = (typeof PALETTE_KEYS)[number];

/** Admin-facing labels, kept next to the keys so they never drift apart. */
export const PALETTE_LABELS: Record<PaletteKey, string> = {
  christmas: "Christmas (green, red, gold)",
  graduation: "Graduation (navy, gold)",
  labor: "Labor Day (amber, orange)",
  independence: "Independence Day (blue, red, gold)",
  halloween: "Halloween (purple, orange)",
  valentines: "Valentine's (magenta, rose, pink)",
  lunar: "Lunar New Year (gold, crimson, amber)",
  newyear: "New Year (violet, gold, cyan)",
  summer: "Spring / Summer (teal, amber, coral)",
  custom: "Custom colors",
};

export const MOTIF_LABELS: Record<PresetPaletteKey, string> = {
  christmas: "Christmas (snow, Santa hat, twinkling lights)",
  graduation: "Graduation (confetti, mortarboard, gold trim)",
  labor: "Labor Day (sparks, hard hat, craft trim)",
  independence: "Independence Day (stars, PH sun, tri-color ribbon)",
  halloween: "Halloween (wisps, witch hat, glowing garland)",
  valentines: "Valentine's (floating hearts, heart badge, gradient trim)",
  lunar: "Lunar New Year (rising lanterns, lantern badge, gold trim)",
  newyear: "New Year / Celebration (stars, firework badge, glowing garland)",
  summer: "Spring / Summer (drifting petals, flower badge, gradient trim)",
};

/** Preview swatches mirroring src/styles/seasons.css (verified by unit tests). */
export const PALETTE_SWATCHES: Record<
  PresetPaletteKey,
  { primary: string; via: string; to: string; darkPrimary: string }
> = {
  christmas: {
    primary: "hsl(150 62% 29%)",
    via: "hsl(352 74% 50%)",
    to: "hsl(43 88% 38%)",
    darkPrimary: "hsl(150 62% 36%)",
  },
  graduation: {
    primary: "hsl(228 66% 34%)",
    via: "hsl(43 88% 38%)",
    to: "hsl(32 82% 45%)",
    darkPrimary: "hsl(228 66% 63%)",
  },
  labor: {
    primary: "hsl(42 92% 28%)",
    via: "hsl(28 90% 47%)",
    to: "hsl(14 82% 50%)",
    darkPrimary: "hsl(42 92% 35%)",
  },
  independence: {
    primary: "hsl(222 84% 40%)",
    via: "hsl(352 74% 50%)",
    to: "hsl(43 88% 38%)",
    darkPrimary: "hsl(222 84% 62%)",
  },
  halloween: {
    primary: "hsl(276 64% 52%)",
    via: "hsl(28 90% 47%)",
    to: "hsl(14 82% 50%)",
    darkPrimary: "hsl(276 64% 62%)",
  },
  valentines: {
    primary: "hsl(318 68% 40%)",
    via: "hsl(345 80% 54%)",
    to: "hsl(330 78% 60%)",
    darkPrimary: "hsl(318 70% 66%)",
  },
  lunar: {
    primary: "hsl(44 92% 26%)",
    via: "hsl(352 78% 48%)",
    to: "hsl(24 90% 48%)",
    darkPrimary: "hsl(44 92% 54%)",
  },
  newyear: {
    primary: "hsl(252 68% 46%)",
    via: "hsl(43 90% 46%)",
    to: "hsl(196 90% 48%)",
    darkPrimary: "hsl(252 76% 68%)",
  },
  summer: {
    primary: "hsl(188 78% 27%)",
    via: "hsl(34 92% 48%)",
    to: "hsl(348 82% 56%)",
    darkPrimary: "hsl(188 72% 48%)",
  },
};

export function isPresetPaletteKey(value: unknown): value is PresetPaletteKey {
  return (
    typeof value === "string" &&
    (PRESET_PALETTE_KEYS as readonly string[]).includes(value)
  );
}

export function isPaletteKey(value: unknown): value is PaletteKey {
  return (
    typeof value === "string" &&
    (PALETTE_KEYS as readonly string[]).includes(value)
  );
}
