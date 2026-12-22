// src/modules/public/site-season/motif-config.ts
// Pure, dependency-free motif configuration model, templates, and resolver.
// No raw SVG or arbitrary external URLs are accepted — only safe enums,
// sanitized short emoji tokens, and Directus file UUIDs served via /api/assets/<uuid>.

import { isPresetPaletteKey, type PresetPaletteKey } from "./palettes";

export const PARTICLE_SHAPES = [
  "none",
  "snow",
  "confetti",
  "sparks",
  "stars",
  "wisps",
  "hearts",
  "petals",
  "lanterns",
  "bubbles",
  "emoji",
] as const;
export type ParticleShape = (typeof PARTICLE_SHAPES)[number];

export const PARTICLE_MOTIONS = ["fall", "rise", "drift"] as const;
export type ParticleMotion = (typeof PARTICLE_MOTIONS)[number];

export const PARTICLE_DENSITIES = ["subtle", "normal", "lively"] as const;
export type ParticleDensity = (typeof PARTICLE_DENSITIES)[number];

export const LOGO_ACCESSORIES = [
  "none",
  "santa_hat",
  "mortarboard",
  "hard_hat",
  "ph_sun",
  "witch_hat",
  "heart",
  "lantern",
  "firework",
  "crown",
  "flower",
  "emoji",
  "upload",
] as const;
export type LogoAccessory = (typeof LOGO_ACCESSORIES)[number];

export const SIDEBAR_TRIMS = [
  "none",
  "string_lights",
  "gold_trim",
  "craft_trim",
  "tri_ribbon",
  "glowing_garland",
  "gradient_line",
] as const;
export type SidebarTrim = (typeof SIDEBAR_TRIMS)[number];

export const SEARCH_ACCENT_STYLES = [
  "match_logo",
  "none",
  "holly",
  "cap",
  "sparkle",
  "ribbon",
  "moon",
  "heart",
  "lantern",
  "firework",
  "flower",
  "emoji",
  "upload",
] as const;
export type SearchAccentStyle = (typeof SEARCH_ACCENT_STYLES)[number];

export const PATTERN_STYLES = [
  "none",
  "snow",
  "confetti",
  "stars",
  "hearts",
  "petals",
  "lanterns",
  "waves",
  "dots",
  "bats",
] as const;
export type PatternStyle = (typeof PATTERN_STYLES)[number];

export const EXTENDED_MOTIF_TEMPLATES = [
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
export type MotifTemplateKey = (typeof EXTENDED_MOTIF_TEMPLATES)[number];

export const MOTIF_KEY_OPTIONS = [...EXTENDED_MOTIF_TEMPLATES, "custom"] as const;
export type MotifKeyOption = (typeof MOTIF_KEY_OPTIONS)[number];

export const MOTIF_TEMPLATE_LABELS: Record<MotifKeyOption, string> = {
  christmas: "Christmas (snow, Santa hat, twinkling lights)",
  graduation: "Graduation (confetti, mortarboard, gold trim)",
  labor: "Labor Day (sparks, hard hat, craft trim)",
  independence: "Independence Day (stars, PH sun, tri-color ribbon)",
  halloween: "Halloween (wisps, witch hat, glowing garland)",
  valentines: "Valentine's (floating hearts, heart badge, gradient trim)",
  lunar: "Lunar New Year (rising lanterns, lantern badge, gold trim)",
  newyear: "New Year / Celebration (confetti & stars, firework badge)",
  summer: "Spring / Summer (drifting petals, flower badge, gradient trim)",
  custom: "Custom mix & match",
};

export const PARTICLE_SHAPE_LABELS: Record<ParticleShape, string> = {
  none: "None",
  snow: "Snowflakes & bokeh",
  confetti: "Confetti & caps",
  sparks: "Rising sparks & gears",
  stars: "Stars & ribbons",
  wisps: "Wisps & bats",
  hearts: "Floating hearts",
  petals: "Drifting petals",
  lanterns: "Glowing lanterns",
  bubbles: "Soft bubbles",
  emoji: "Custom emoji",
};

export const PARTICLE_MOTION_LABELS: Record<ParticleMotion, string> = {
  fall: "Fall gently",
  rise: "Rise upward",
  drift: "Drift across",
};

export const PARTICLE_DENSITY_LABELS: Record<ParticleDensity, string> = {
  subtle: "Subtle",
  normal: "Normal",
  lively: "Lively",
};

export const LOGO_ACCESSORY_LABELS: Record<LogoAccessory, string> = {
  none: "None",
  santa_hat: "Santa hat",
  mortarboard: "Graduation cap",
  hard_hat: "Hard hat",
  ph_sun: "Philippine sun",
  witch_hat: "Witch hat",
  heart: "Heart",
  lantern: "Lantern",
  firework: "Firework spark",
  crown: "Crown",
  flower: "Blossom flower",
  emoji: "Custom emoji",
  upload: "Uploaded sticker (PNG/WebP)",
};

export const SIDEBAR_TRIM_LABELS: Record<SidebarTrim, string> = {
  none: "None",
  string_lights: "Twinkling string lights",
  gold_trim: "Gold shimmer trim",
  craft_trim: "Craft amber trim",
  tri_ribbon: "Tri-color ribbon",
  glowing_garland: "Glowing garland",
  gradient_line: "Season gradient line",
};

export const SEARCH_ACCENT_LABELS: Record<SearchAccentStyle, string> = {
  match_logo: "Match logo badge",
  none: "None",
  holly: "Holly sprigs",
  cap: "Graduation cap",
  sparkle: "Golden sparkle",
  ribbon: "Tri-color ribbon",
  moon: "Crescent moon",
  heart: "Heart",
  lantern: "Lantern",
  firework: "Firework spark",
  flower: "Blossom flower",
  emoji: "Logo / particle emoji",
  upload: "Uploaded sticker",
};

export const PATTERN_STYLE_LABELS: Record<PatternStyle, string> = {
  none: "None",
  snow: "Snowflakes",
  confetti: "Confetti & diamonds",
  stars: "Stars",
  hearts: "Hearts",
  petals: "Petals",
  lanterns: "Lanterns",
  waves: "Soft waves",
  dots: "Minimal dots",
  bats: "Moons & bats",
};

export interface MotifConfig {
  background: {
    enabled: boolean;
    shape: ParticleShape;
    motion: ParticleMotion;
    density: ParticleDensity;
    emojis: string[];
    useSeasonColors: boolean;
  };
  logo: {
    enabled: boolean;
    accessory: LogoAccessory;
    emoji: string | null;
    assetId: string | null;
  };
  sidebar: {
    enabled: boolean;
    trim: SidebarTrim;
    particles: boolean;
  };
  search: {
    enabled: boolean;
    style: SearchAccentStyle;
  };
  messaging: {
    enabled: boolean;
    pattern: PatternStyle;
  };
  banner: {
    enabled: boolean;
    pattern: PatternStyle;
  };
}

/** Fully hydrated config passed to client renderers. */
export interface ResolvedMotifConfig extends MotifConfig {
  /** Legacy preset hint when a classic preset backdrop/render style applies. */
  presetHint: PresetPaletteKey | null;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidAssetUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value.trim());
}

/** Strip control chars and angle brackets, keep a single short emoji/glyph token. */
export function sanitizeEmojiToken(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F<>`"'\\]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, 8);
}

/** Parse space/comma-separated emoji text into at most 3 safe tokens. */
export function parseEmojiList(input: string | readonly string[] | null | undefined): string[] {
  if (!input) return [];
  const rawParts = Array.isArray(input)
    ? input
    : String(input)
        .split(/[\s,]+/)
        .filter(Boolean);
  const out: string[] = [];
  for (const part of rawParts) {
    const token = sanitizeEmojiToken(part);
    if (token && !out.includes(token)) {
      out.push(token);
      if (out.length >= 3) break;
    }
  }
  return out;
}

export function isMotifTemplateKey(value: unknown): value is MotifTemplateKey {
  return (
    typeof value === "string" &&
    (EXTENDED_MOTIF_TEMPLATES as readonly string[]).includes(value)
  );
}

export function isMotifKeyOption(value: unknown): value is MotifKeyOption {
  return (
    typeof value === "string" &&
    (MOTIF_KEY_OPTIONS as readonly string[]).includes(value)
  );
}

export const EMPTY_MOTIF_CONFIG: MotifConfig = {
  background: {
    enabled: false,
    shape: "none",
    motion: "drift",
    density: "normal",
    emojis: [],
    useSeasonColors: true,
  },
  logo: {
    enabled: false,
    accessory: "none",
    emoji: null,
    assetId: null,
  },
  sidebar: {
    enabled: false,
    trim: "none",
    particles: false,
  },
  search: {
    enabled: false,
    style: "none",
  },
  messaging: {
    enabled: false,
    pattern: "none",
  },
  banner: {
    enabled: false,
    pattern: "none",
  },
};

export const MOTIF_TEMPLATES: Record<MotifTemplateKey, MotifConfig> = {
  christmas: {
    background: {
      enabled: true,
      shape: "snow",
      motion: "fall",
      density: "normal",
      emojis: [],
      useSeasonColors: false,
    },
    logo: { enabled: true, accessory: "santa_hat", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "string_lights", particles: true },
    search: { enabled: true, style: "holly" },
    messaging: { enabled: true, pattern: "snow" },
    banner: { enabled: true, pattern: "snow" },
  },
  graduation: {
    background: {
      enabled: true,
      shape: "confetti",
      motion: "fall",
      density: "normal",
      emojis: [],
      useSeasonColors: false,
    },
    logo: { enabled: true, accessory: "mortarboard", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "gold_trim", particles: true },
    search: { enabled: true, style: "cap" },
    messaging: { enabled: true, pattern: "confetti" },
    banner: { enabled: true, pattern: "confetti" },
  },
  labor: {
    background: {
      enabled: true,
      shape: "sparks",
      motion: "rise",
      density: "normal",
      emojis: [],
      useSeasonColors: false,
    },
    logo: { enabled: true, accessory: "hard_hat", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "craft_trim", particles: true },
    search: { enabled: true, style: "sparkle" },
    messaging: { enabled: true, pattern: "dots" },
    banner: { enabled: true, pattern: "dots" },
  },
  independence: {
    background: {
      enabled: true,
      shape: "stars",
      motion: "drift",
      density: "normal",
      emojis: [],
      useSeasonColors: false,
    },
    logo: { enabled: true, accessory: "ph_sun", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "tri_ribbon", particles: true },
    search: { enabled: true, style: "ribbon" },
    messaging: { enabled: true, pattern: "stars" },
    banner: { enabled: true, pattern: "stars" },
  },
  halloween: {
    background: {
      enabled: true,
      shape: "wisps",
      motion: "drift",
      density: "normal",
      emojis: [],
      useSeasonColors: false,
    },
    logo: { enabled: true, accessory: "witch_hat", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "glowing_garland", particles: true },
    search: { enabled: true, style: "moon" },
    messaging: { enabled: true, pattern: "bats" },
    banner: { enabled: true, pattern: "bats" },
  },
  valentines: {
    background: {
      enabled: true,
      shape: "hearts",
      motion: "rise",
      density: "normal",
      emojis: [],
      useSeasonColors: true,
    },
    logo: { enabled: true, accessory: "heart", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "gradient_line", particles: true },
    search: { enabled: true, style: "heart" },
    messaging: { enabled: true, pattern: "hearts" },
    banner: { enabled: true, pattern: "hearts" },
  },
  lunar: {
    background: {
      enabled: true,
      shape: "lanterns",
      motion: "rise",
      density: "normal",
      emojis: [],
      useSeasonColors: true,
    },
    logo: { enabled: true, accessory: "lantern", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "gold_trim", particles: true },
    search: { enabled: true, style: "lantern" },
    messaging: { enabled: true, pattern: "lanterns" },
    banner: { enabled: true, pattern: "lanterns" },
  },
  newyear: {
    background: {
      enabled: true,
      shape: "stars",
      motion: "rise",
      density: "lively",
      emojis: [],
      useSeasonColors: true,
    },
    logo: { enabled: true, accessory: "firework", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "glowing_garland", particles: true },
    search: { enabled: true, style: "firework" },
    messaging: { enabled: true, pattern: "stars" },
    banner: { enabled: true, pattern: "stars" },
  },
  summer: {
    background: {
      enabled: true,
      shape: "petals",
      motion: "drift",
      density: "normal",
      emojis: [],
      useSeasonColors: true,
    },
    logo: { enabled: true, accessory: "flower", emoji: null, assetId: null },
    sidebar: { enabled: true, trim: "gradient_line", particles: true },
    search: { enabled: true, style: "flower" },
    messaging: { enabled: true, pattern: "petals" },
    banner: { enabled: true, pattern: "petals" },
  },
};

export function cloneMotifTemplate(templateKey: MotifTemplateKey | null): MotifConfig {
  const src = templateKey ? MOTIF_TEMPLATES[templateKey] : EMPTY_MOTIF_CONFIG;
  return {
    background: { ...src.background, emojis: [...src.background.emojis] },
    logo: { ...src.logo },
    sidebar: { ...src.sidebar },
    search: { ...src.search },
    messaging: { ...src.messaging },
    banner: { ...src.banner },
  };
}

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/** Parse raw JSON string or object from Directus/DB into a plain record. */
export function parseRawMotifConfig(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  if (typeof raw === "string") {
    try {
      return asRecord(JSON.parse(raw));
    } catch {
      return null;
    }
  }
  return asRecord(raw);
}

/**
 * Hydrates a complete, safe ResolvedMotifConfig from a row's palette_key, motif_key,
 * and optional motif_config JSON. Returns null when the row has no visual motif at all.
 */
export function resolveMotifConfig(
  paletteKey: string,
  motifKey: string | null | undefined,
  rawConfig: unknown
): ResolvedMotifConfig | null {
  const parsed = parseRawMotifConfig(rawConfig);

  // Determine the base template:
  // - Explicit motif_key wins (works for both preset and custom palettes).
  // - If motif_key is "none", disable motif completely unless custom overrides are present.
  // - If motif_key is null/unset: preset palettes default to their matching preset template;
  //   custom palettes default to null (colors only) unless motif_config is provided.
  let templateKey: MotifTemplateKey | null = null;
  if (motifKey === "none") {
    templateKey = null;
  } else if (isMotifTemplateKey(motifKey)) {
    templateKey = motifKey;
  } else if (motifKey === "custom") {
    templateKey = null;
  } else if (isPresetPaletteKey(paletteKey)) {
    templateKey = paletteKey;
  }

  if (!templateKey && !parsed) {
    return null;
  }

  const base = cloneMotifTemplate(templateKey);
  if (!parsed) {
    return {
      ...base,
      presetHint: templateKey && isPresetPaletteKey(templateKey) ? templateKey : null,
    };
  }

  const bg = asRecord(parsed.background);
  const logo = asRecord(parsed.logo);
  const sidebar = asRecord(parsed.sidebar);
  const search = asRecord(parsed.search);
  const messaging = asRecord(parsed.messaging);
  const banner = asRecord(parsed.banner);

  const background: MotifConfig["background"] = {
    enabled: pickBool(bg?.enabled, base.background.enabled),
    shape: pickEnum(bg?.shape, PARTICLE_SHAPES, base.background.shape),
    motion: pickEnum(bg?.motion, PARTICLE_MOTIONS, base.background.motion),
    density: pickEnum(bg?.density, PARTICLE_DENSITIES, base.background.density),
    emojis:
      bg && "emojis" in bg
        ? parseEmojiList(bg.emojis as string[] | string | null)
        : base.background.emojis,
    useSeasonColors: pickBool(
      bg?.useSeasonColors,
      paletteKey === "custom" ? true : base.background.useSeasonColors
    ),
  };

  const logoAccessory = pickEnum(logo?.accessory, LOGO_ACCESSORIES, base.logo.accessory);
  const logoConfig: MotifConfig["logo"] = {
    enabled: pickBool(logo?.enabled, base.logo.enabled),
    accessory: logoAccessory,
    emoji:
      logo && "emoji" in logo ? sanitizeEmojiToken(logo.emoji) : base.logo.emoji,
    assetId:
      logo && "assetId" in logo
        ? isValidAssetUuid(logo.assetId)
          ? logo.assetId.trim()
          : null
        : base.logo.assetId,
  };

  const sidebarConfig: MotifConfig["sidebar"] = {
    enabled: pickBool(sidebar?.enabled, base.sidebar.enabled),
    trim: pickEnum(sidebar?.trim, SIDEBAR_TRIMS, base.sidebar.trim),
    particles: pickBool(sidebar?.particles, base.sidebar.particles),
  };

  const searchConfig: MotifConfig["search"] = {
    enabled: pickBool(search?.enabled, base.search.enabled),
    style: pickEnum(search?.style, SEARCH_ACCENT_STYLES, base.search.style),
  };

  const messagingConfig: MotifConfig["messaging"] = {
    enabled: pickBool(messaging?.enabled, base.messaging.enabled),
    pattern: pickEnum(messaging?.pattern, PATTERN_STYLES, base.messaging.pattern),
  };

  const bannerConfig: MotifConfig["banner"] = {
    enabled: pickBool(banner?.enabled, base.banner.enabled),
    pattern: pickEnum(banner?.pattern, PATTERN_STYLES, base.banner.pattern),
  };

  return {
    background,
    logo: logoConfig,
    sidebar: sidebarConfig,
    search: searchConfig,
    messaging: messagingConfig,
    banner: bannerConfig,
    presetHint:
      templateKey && isPresetPaletteKey(templateKey) && !background.useSeasonColors
        ? templateKey
        : null,
  };
}

export function formatMotifAssetUrl(assetId: string | null | undefined): string | null {
  if (!isValidAssetUuid(assetId)) return null;
  return `/api/assets/${assetId.trim()}`;
}
