// src/modules/vos-admin/seasonal-themes/types/season.schema.ts
import { z } from "zod";
import { PALETTE_KEYS } from "../../../public/site-season/palettes";
import { HEX_COLOR_RE } from "../../../public/site-season/custom-palette";
import {
  LOGO_ACCESSORIES,
  MOTIF_KEY_OPTIONS,
  PARTICLE_DENSITIES,
  PARTICLE_MOTIONS,
  PARTICLE_SHAPES,
  PATTERN_STYLES,
  SEARCH_ACCENT_STYLES,
  SIDEBAR_TRIMS,
  UUID_RE,
  parseEmojiList,
  sanitizeEmojiToken,
} from "../../../public/site-season/motif-config";
import { SAFE_INTERNAL_HREF } from "../../../public/site-season/site-season.helpers";
import { SEASON_KEY_PATTERN } from "../../../public/site-season/season-preview";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const optionalTrimmedString = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer.`)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalHexColor = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null))
  .refine((v) => v === null || HEX_COLOR_RE.test(v), {
    message: "Color must be a 6-digit hex value like #1d7a4c.",
  });

const optionalMotifKey = z
  .union([z.enum(MOTIF_KEY_OPTIONS), z.literal("none"), z.literal("")])
  .nullable()
  .optional()
  .transform((v) => (v ? v : null));

const optionalAssetUuid = z
  .string()
  .trim()
  .nullable()
  .optional()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || UUID_RE.test(v), {
    message: "Sticker asset must be a valid Directus file UUID.",
  });

const optionalEmoji = z
  .string()
  .nullable()
  .optional()
  .transform((v) => sanitizeEmojiToken(v));

export const motifConfigSchema = z.object({
  background: z.object({
    enabled: z.boolean(),
    shape: z.enum(PARTICLE_SHAPES),
    motion: z.enum(PARTICLE_MOTIONS),
    density: z.enum(PARTICLE_DENSITIES),
    emojis: z
      .array(z.string())
      .max(3, "Use at most 3 particle emojis.")
      .transform((arr) => parseEmojiList(arr)),
    useSeasonColors: z.boolean(),
  }),
  logo: z.object({
    enabled: z.boolean(),
    accessory: z.enum(LOGO_ACCESSORIES),
    emoji: optionalEmoji,
    assetId: optionalAssetUuid,
  }),
  sidebar: z.object({
    enabled: z.boolean(),
    trim: z.enum(SIDEBAR_TRIMS),
    particles: z.boolean(),
  }),
  search: z.object({
    enabled: z.boolean(),
    style: z.enum(SEARCH_ACCENT_STYLES),
  }),
  messaging: z.object({
    enabled: z.boolean(),
    pattern: z.enum(PATTERN_STYLES),
  }),
  banner: z.object({
    enabled: z.boolean(),
    pattern: z.enum(PATTERN_STYLES),
  }),
});

export const seasonUpsertSchema = z
  .object({
    season_key: z
      .string()
      .trim()
      .toLowerCase()
      .regex(
        SEASON_KEY_PATTERN,
        "Key must be lowercase letters, numbers, hyphens, or underscores (max 64 chars)."
      )
      .refine((v) => v !== "default", {
        message: '"default" is reserved for the base blue theme.',
      }),
    season_name: z
      .string()
      .trim()
      .min(1, "Season name is required.")
      .max(120, "Season name must be 120 characters or fewer."),
    palette_key: z.enum(PALETTE_KEYS, {
      message: "Choose a preset palette or Custom colors.",
    }),
    custom_primary_hex: optionalHexColor,
    custom_via_hex: optionalHexColor,
    custom_to_hex: optionalHexColor,
    motif_key: optionalMotifKey,
    motif_config: motifConfigSchema.nullable().optional().transform((v) => v ?? null),
    start_date: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "Start date must be a valid YYYY-MM-DD date."),
    end_date: z
      .string()
      .trim()
      .refine(isValidCalendarDate, "End date must be a valid YYYY-MM-DD date."),
    recurs_yearly: z.boolean(),
    priority: z
      .number()
      .int("Priority must be a whole number.")
      .min(0, "Priority must be 0 or higher.")
      .max(9999, "Priority must be 9999 or lower."),
    is_active: z.boolean(),
    is_pinned: z.boolean().default(false),
    decor_enabled: z.boolean().default(true),
    banner_enabled: z.boolean(),
    banner_scope: z.enum(["home", "public"]).default("home"),
    banner_badge: optionalTrimmedString(40),
    banner_text: optionalTrimmedString(200),
    banner_cta_label: optionalTrimmedString(60),
    banner_cta_href: optionalTrimmedString(300),
    banner_dismissible: z.boolean().default(true),
    banner_show_end_date: z.boolean().default(false),
    content_version: z.number().int().positive().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.recurs_yearly && data.end_date < data.start_date) {
      ctx.addIssue({
        code: "custom",
        path: ["end_date"],
        message: "End date must be on or after start date for one-off seasons.",
      });
    }

    if (data.palette_key === "custom") {
      if (!data.custom_primary_hex) {
        ctx.addIssue({
          code: "custom",
          path: ["custom_primary_hex"],
          message: "Primary color hex is required for custom themes.",
        });
      }
      if (!data.custom_via_hex) {
        ctx.addIssue({
          code: "custom",
          path: ["custom_via_hex"],
          message: "Accent 1 hex is required for custom themes.",
        });
      }
      if (!data.custom_to_hex) {
        ctx.addIssue({
          code: "custom",
          path: ["custom_to_hex"],
          message: "Accent 2 hex is required for custom themes.",
        });
      }
    }

    if (data.banner_cta_href && !SAFE_INTERNAL_HREF.test(data.banner_cta_href)) {
      ctx.addIssue({
        code: "custom",
        path: ["banner_cta_href"],
        message: 'CTA link must be a relative path starting with "/" (not "//" or "/\\").',
      });
    }

    if (data.banner_enabled) {
      if (!data.banner_text) {
        ctx.addIssue({
          code: "custom",
          path: ["banner_text"],
          message: "Banner text is required when the announcement banner is enabled.",
        });
      }
      if (!data.banner_cta_label) {
        ctx.addIssue({
          code: "custom",
          path: ["banner_cta_label"],
          message: "Button label is required when the announcement banner is enabled.",
        });
      }
      if (!data.banner_cta_href) {
        ctx.addIssue({
          code: "custom",
          path: ["banner_cta_href"],
          message: "CTA link is required when the announcement banner is enabled.",
        });
      }
    }
  });

export const seasonPinActionSchema = z.object({
  action: z.enum(["pin", "unpin"]),
});

export type SeasonUpsertInput = z.infer<typeof seasonUpsertSchema>;
