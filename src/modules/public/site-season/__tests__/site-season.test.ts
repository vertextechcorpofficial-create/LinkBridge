// src/modules/public/site-season/__tests__/site-season.test.ts
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PRESET_PALETTE_KEYS, PALETTE_SWATCHES } from "../palettes";
import { deriveCustomPalette } from "../custom-palette";
import {
  EXTENDED_MOTIF_TEMPLATES,
  cloneMotifTemplate,
  formatMotifAssetUrl,
  parseEmojiList,
  resolveMotifConfig,
} from "../motif-config";
import { resolveActiveSeason } from "../site-season.helpers";
import {
  signPreviewTokenWithSecret,
  verifyPreviewTokenWithSecret,
} from "../season-preview-server";
import type { SiteSeasonRow } from "../types";
import { seasonUpsertSchema } from "../../../vos-admin/seasonal-themes/types/season.schema";
import {
  buildOverlapWarnings,
  getSeasonStatus,
  isSeasonExpired,
  seasonsOverlap,
} from "../../../vos-admin/seasonal-themes/services/season.helpers";
import type { AdminSeasonRecord } from "../../../vos-admin/seasonal-themes/types/season.types";
import { safeParseSettings } from "../../../../components/theme/theme-settings";

function makeRow(overrides: Partial<SiteSeasonRow>): SiteSeasonRow {
  return {
    season_id: 1,
    season_key: "christmas",
    season_name: "Christmas Season",
    palette_key: "christmas",
    custom_primary_hex: null,
    custom_via_hex: null,
    custom_to_hex: null,
    motif_key: null,
    motif_config: null,
    start_date: "2000-12-01",
    end_date: "2000-01-06",
    recurs_yearly: true,
    priority: 50,
    is_active: true,
    is_pinned: false,
    decor_enabled: true,
    banner_enabled: true,
    banner_scope: "home",
    banner_badge: "Holiday Hiring",
    banner_text: "Holiday hiring is on.",
    banner_cta_label: "Browse jobs",
    banner_cta_href: "/find-jobs",
    banner_dismissible: true,
    banner_show_end_date: false,
    content_version: 1,
    created_at: null,
    updated_at: null,
    deleted_at: null,
    ...overrides,
  };
}

// --- WCAG contrast math ---
type Triplet = [number, number, number];

function parseTriplet(raw: string): Triplet {
  const m = /^(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/.exec(raw.trim());
  assert.ok(m, `Expected bare HSL triplet "H S% L%", got: "${raw}"`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function hslToRgb([h, s, l]: Triplet): [number, number, number] {
  const sn = s / 100;
  const ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return ln - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
}

function luminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRgb(a: [number, number, number], b: [number, number, number]): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function compositeOver(top: Triplet, base: Triplet, alpha: number): [number, number, number] {
  const t = hslToRgb(top);
  const b = hslToRgb(base);
  return [
    t[0] * alpha + b[0] * (1 - alpha),
    t[1] * alpha + b[1] * (1 - alpha),
    t[2] * alpha + b[2] * (1 - alpha),
  ];
}

function extractCssBlock(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^|\\n)\\s*${escaped}\\s*\\{([\\s\\S]*?)\\}`, "m");
  const match = re.exec(css);
  assert.ok(match, `Missing CSS block for selector: ${selector}`);
  const vars: Record<string, string> = {};
  for (const line of match[1]!.split("\n")) {
    const vm = /^\s*(--[a-z0-9-]+)\s*:\s*([^;]+);/.exec(line);
    if (vm) vars[vm[1]!] = vm[2]!.trim();
  }
  return vars;
}

function runTests() {
  // 1. Resolver: year-wrap + Asia/Manila midnight boundary
  const christmas = makeRow({ season_id: 5, season_key: "christmas", palette_key: "christmas" });
  assert.equal(
    resolveActiveSeason([christmas], new Date("2026-11-30T15:59:59Z")),
    null,
    "Nov 30 23:59 Manila should not match Dec 1 start"
  );
  assert.equal(
    resolveActiveSeason([christmas], new Date("2026-11-30T16:00:00Z"))?.seasonKey,
    "christmas",
    "Dec 1 00:00 Manila (Nov 30 16:00 UTC) must match Christmas"
  );
  assert.equal(
    resolveActiveSeason([christmas], new Date("2027-01-06T15:59:59Z"))?.seasonKey,
    "christmas",
    "Jan 6 23:59 Manila must still match year-wrapped Christmas"
  );
  assert.equal(
    resolveActiveSeason([christmas], new Date("2027-01-06T16:00:00Z")),
    null,
    "Jan 7 00:00 Manila must end Christmas"
  );

  // 2. Priority overlap: Labor Day beats Graduation
  const labor = makeRow({
    season_id: 1,
    season_key: "labor",
    season_name: "Labor Day",
    palette_key: "labor",
    start_date: "2000-04-28",
    end_date: "2000-05-03",
    priority: 10,
  });
  const graduation = makeRow({
    season_id: 4,
    season_key: "graduation",
    season_name: "Graduation Season",
    palette_key: "graduation",
    start_date: "2000-03-15",
    end_date: "2000-04-30",
    priority: 40,
  });
  assert.equal(
    resolveActiveSeason([graduation, labor], new Date("2026-04-29T04:00:00Z"))?.seasonKey,
    "labor",
    "Lower priority number (10) must win over higher (40)"
  );

  // 3. Equal-priority tie-break: latest start (month-day), then lowest season_id
  const earlyStart = makeRow({
    season_id: 1,
    season_key: "early",
    palette_key: "graduation",
    start_date: "2000-04-01",
    end_date: "2000-04-30",
    priority: 20,
  });
  const laterStartHighId = makeRow({
    season_id: 9,
    season_key: "later-high",
    palette_key: "labor",
    start_date: "2000-04-15",
    end_date: "2000-04-30",
    priority: 20,
  });
  const laterStartLowId = makeRow({
    season_id: 3,
    season_key: "later-low",
    palette_key: "halloween",
    start_date: "2000-04-15",
    end_date: "2000-04-30",
    priority: 20,
  });
  assert.equal(
    resolveActiveSeason([earlyStart, laterStartHighId], new Date("2026-04-20T04:00:00Z"))?.seasonKey,
    "later-high",
    "Equal priority must break tie by latest start month-day"
  );
  assert.equal(
    resolveActiveSeason(
      [laterStartHighId, laterStartLowId],
      new Date("2026-04-20T04:00:00Z")
    )?.seasonKey,
    "later-low",
    "Equal priority and start must break tie by lowest season_id"
  );

  // 4. Inactive, deleted, and one-off rows
  const inactive = makeRow({ season_id: 20, season_key: "draft-xmas", is_active: false });
  const deleted = makeRow({
    season_id: 21,
    season_key: "deleted-xmas",
    deleted_at: "2026-12-01 10:00:00",
  });
  assert.equal(resolveActiveSeason([inactive, deleted], new Date("2026-12-10T04:00:00Z")), null);

  const oneOff = makeRow({
    season_id: 22,
    season_key: "anniversary-2026",
    palette_key: "independence",
    start_date: "2026-08-01",
    end_date: "2026-08-10",
    recurs_yearly: false,
  });
  assert.equal(
    resolveActiveSeason([oneOff], new Date("2026-08-05T04:00:00Z"))?.seasonKey,
    "anniversary-2026"
  );
  assert.equal(
    resolveActiveSeason([oneOff], new Date("2027-08-05T04:00:00Z")),
    null,
    "One-off season must not repeat next year"
  );

  // 5. Preview matches season_key (including banner), inactive allowed only with includeInactive
  const draftBanner = makeRow({
    season_id: 30,
    season_key: "custom-holiday",
    palette_key: "christmas",
    is_active: false,
    banner_enabled: true,
    banner_text: "Preview banner",
    banner_cta_label: "Go",
    banner_cta_href: "/find-jobs",
  });
  assert.equal(
    resolveActiveSeason([draftBanner], new Date("2026-07-01T04:00:00Z"), {
      previewKey: "christmas",
      includeInactive: true,
    }),
    null,
    "Preview must match season_key, not palette_key"
  );
  assert.equal(
    resolveActiveSeason([draftBanner], new Date("2026-07-01T04:00:00Z"), {
      previewKey: "custom-holiday",
      includeInactive: false,
    }),
    null,
    "Inactive row must not preview when includeInactive is false"
  );
  const previewed = resolveActiveSeason([draftBanner], new Date("2026-07-01T04:00:00Z"), {
    previewKey: "custom-holiday",
    includeInactive: true,
  });
  assert.equal(previewed?.seasonKey, "custom-holiday");
  assert.equal(previewed?.decorEnabled, true);
  assert.equal(previewed?.banner?.text, "Preview banner");

  const colorsOnlyRow = makeRow({ season_key: "colors-only", decor_enabled: false });
  assert.equal(
    resolveActiveSeason([colorsOnlyRow], new Date("2026-12-05T04:00:00Z"))?.decorEnabled,
    false,
    "decor_enabled: false must propagate to ActiveSeason.decorEnabled"
  );
  assert.equal(
    resolveActiveSeason([deleted], new Date("2026-07-01T04:00:00Z"), {
      previewKey: "deleted-xmas",
      includeInactive: true,
    }),
    null,
    "Soft-deleted rows must never preview"
  );

  // 6. Unsafe banner href is suppressed defensively in resolver
  const badHrefRow = makeRow({ banner_cta_href: "//evil.com" });
  assert.equal(
    resolveActiveSeason([badHrefRow], new Date("2026-12-05T04:00:00Z"))?.banner,
    null
  );

  // 7. Overlap warnings helper
  const adminLabor: AdminSeasonRecord = {
    ...labor,
    created_by_user_id: null,
    updated_by_user_id: null,
    updated_by_name: null,
  };
  const adminGrad: AdminSeasonRecord = {
    ...graduation,
    created_by_user_id: null,
    updated_by_user_id: null,
    updated_by_name: null,
  };
  const warnings = buildOverlapWarnings([adminLabor, adminGrad]);
  assert.equal(warnings.get(adminGrad.season_id)?.[0]?.winnerName, "Labor Day");

  // 8. Zod schema validation
  const validInput = {
    season_key: "christmas-2026",
    season_name: "Christmas",
    palette_key: "christmas",
    start_date: "2000-12-01",
    end_date: "2000-01-06",
    recurs_yearly: true,
    priority: 50,
    is_active: true,
    decor_enabled: true,
    banner_enabled: true,
    banner_text: "Holiday hiring",
    banner_cta_label: "Browse",
    banner_cta_href: "/find-jobs?q=seasonal",
  };
  const parsedOmitted = seasonUpsertSchema.safeParse({ ...validInput, decor_enabled: undefined });
  assert.equal(parsedOmitted.success, true);
  assert.equal(parsedOmitted.data?.decor_enabled, true, "decor_enabled defaults to true when omitted");
  const parsedDecorOff = seasonUpsertSchema.safeParse({ ...validInput, decor_enabled: false });
  assert.equal(parsedDecorOff.success, true);
  assert.equal(parsedDecorOff.data?.decor_enabled, false);

  assert.equal(
    seasonUpsertSchema.safeParse({ ...validInput, palette_key: "neon" }).success,
    false,
    "Unknown palette must fail"
  );
  assert.equal(
    seasonUpsertSchema.safeParse({ ...validInput, season_key: "default" }).success,
    false,
    'Reserved key "default" must fail'
  );
  for (const badHref of ["//evil.com", "/\\evil.com", "javascript:alert(1)", "https://evil.com"]) {
    assert.equal(
      seasonUpsertSchema.safeParse({ ...validInput, banner_cta_href: badHref }).success,
      false,
      `Unsafe href "${badHref}" must fail`
    );
  }
  assert.equal(
    seasonUpsertSchema.safeParse({
      ...validInput,
      recurs_yearly: false,
      start_date: "2026-12-10",
      end_date: "2026-12-01",
    }).success,
    false,
    "One-off reversed dates must fail"
  );

  // 9. Palettes vs seasons.css coverage, WCAG AA contrast matrix (4.5:1), and destructive hue guard
  const rootDir = path.resolve(__dirname, "../../../../..");
  const globalsCss = fs.readFileSync(path.join(rootDir, "src/app/globals.css"), "utf8");
  const seasonsCss = fs.readFileSync(path.join(rootDir, "src/styles/seasons.css"), "utf8");

  const baseLight = extractCssBlock(globalsCss, ":root");
  const baseDark = extractCssBlock(globalsCss, ".dark");
  const destructiveHue = parseTriplet(baseLight["--destructive"]!)[0];

  const REQUIRED_VARS = [
    "--primary",
    "--primary-foreground",
    "--ring",
    "--sidebar-primary",
    "--sidebar-primary-foreground",
    "--sidebar-ring",
    "--season-glow",
    "--season-via",
    "--season-to",
  ];

  for (const key of PRESET_PALETTE_KEYS) {
    const lightVars = extractCssBlock(seasonsCss, `:root[data-palette="${key}"]`);
    const darkVars = extractCssBlock(seasonsCss, `.dark[data-palette="${key}"]`);

    for (const v of REQUIRED_VARS) {
      assert.ok(lightVars[v], `${key} light missing ${v}`);
      assert.ok(darkVars[v], `${key} dark missing ${v}`);
    }

    // Keep PALETTE_SWATCHES in sync with seasons.css
    const sw = PALETTE_SWATCHES[key];
    assert.equal(sw.primary, `hsl(${lightVars["--primary"]})`, `${key} light swatch mismatch`);
    assert.equal(sw.darkPrimary, `hsl(${darkVars["--primary"]})`, `${key} dark swatch mismatch`);
    assert.equal(sw.via, lightVars["--season-via"], `${key} via swatch mismatch`);
    assert.equal(sw.to, lightVars["--season-to"], `${key} to swatch mismatch`);

    for (const [mode, vars, base] of [
      ["light", lightVars, baseLight],
      ["dark", darkVars, baseDark],
    ] as const) {
      const primary = parseTriplet(vars["--primary"]!);
      const primaryFg = parseTriplet(vars["--primary-foreground"]!);
      const sidebarPrimary = parseTriplet(vars["--sidebar-primary"]!);
      const sidebarFg = parseTriplet(vars["--sidebar-primary-foreground"]!);
      const bg = parseTriplet(base["--background"]!);
      const card = parseTriplet(base["--card"]!);
      const sidebar = parseTriplet(base["--sidebar"]!);

      // Destructive hue guard (>= 40 deg from destructive hue)
      const diff = Math.abs(primary[0] - destructiveHue);
      const hueDist = Math.min(diff, 360 - diff);
      assert.ok(
        hueDist >= 40,
        `${key} ${mode} primary hue (${primary[0]}) is within 40° of destructive (${destructiveHue})`
      );

      // Six WCAG AA (4.5:1) contrast checks
      const pairs: Array<[string, [number, number, number], [number, number, number]]> = [
        ["primary-fg on primary", hslToRgb(primaryFg), hslToRgb(primary)],
        ["primary on background", hslToRgb(primary), hslToRgb(bg)],
        ["primary on bg-primary/10 banner", hslToRgb(primary), compositeOver(primary, bg, 0.1)],
        ["primary on card", hslToRgb(primary), hslToRgb(card)],
        ["sidebar-primary-fg on sidebar-primary", hslToRgb(sidebarFg), hslToRgb(sidebarPrimary)],
        ["sidebar-primary on sidebar", hslToRgb(sidebarPrimary), hslToRgb(sidebar)],
      ];

      for (const [label, c1, c2] of pairs) {
        const ratio = contrastRgb(c1, c2);
        assert.ok(
          ratio >= 4.5,
          `${key} ${mode}: ${label} contrast is ${ratio.toFixed(2)} (< 4.5)`
        );
      }
    }
  }

  // 10. Dynamic seasonal element CSS hooks exist under data-season-decor="on"
  for (const requiredSlot of [
    '[data-slot="button"][data-variant="default"]',
    '[data-slot="badge"][data-variant="default"]',
    '[data-slot="card"]',
    '[data-slot="message-bubble-own"]',
    '[data-slot="message-date-divider"]',
    '[data-slot="message-composer"]',
    '[data-slot="message-send"]',
  ]) {
    assert.ok(
      seasonsCss.includes(`:root[data-palette][data-season-decor="on"] ${requiredSlot}`),
      `seasons.css missing dynamic seasonal rule for ${requiredSlot}`
    );
  }
  assert.ok(
    !seasonsCss.includes('[data-variant="destructive"]'),
    "seasons.css must never override destructive button/badge variants"
  );

  // 11. Pinned manual override & custom hex palette tests
  const pinnedHalloween = makeRow({
    season_id: 99,
    season_key: "halloween",
    palette_key: "halloween",
    start_date: "2000-10-24",
    end_date: "2000-10-31",
    is_active: true,
    is_pinned: true,
    banner_scope: "public",
    banner_show_end_date: true,
  });
  const resolvedPinned = resolveActiveSeason(
    [christmas, pinnedHalloween],
    new Date("2026-12-15T04:00:00Z")
  );
  assert.equal(
    resolvedPinned?.seasonKey,
    "halloween",
    "Pinned active season must beat scheduled Christmas even outside its dates"
  );
  assert.equal(resolvedPinned?.isPinned, true);
  assert.equal(resolvedPinned?.banner?.scope, "public");
  assert.equal(resolvedPinned?.banner?.endDateLabel, "Ends Oct 31");

  const inactivePinned = makeRow({
    season_id: 100,
    season_key: "paused-pin",
    palette_key: "labor",
    is_active: false,
    is_pinned: true,
  });
  assert.equal(
    resolveActiveSeason([inactivePinned], new Date("2026-07-01T04:00:00Z")),
    null,
    "Inactive pinned row must not activate"
  );

  // Custom hex palette: arbitrary colors (dark, neon yellow, pure white, red) always produce >= 4.5:1 AA contrast
  for (const hex of ["#0f766e", "#facc15", "#ffffff", "#000000", "#ec4899"]) {
    const derived = deriveCustomPalette(hex, "#06b6d4", "#6366f1");
    assert.ok(derived, `Expected valid custom palette for ${hex}`);
    assert.ok(
      derived.light.minContrast >= 4.5,
      `Custom light contrast for ${hex} was ${derived.light.minContrast.toFixed(2)}`
    );
    assert.ok(
      derived.dark.minContrast >= 4.5,
      `Custom dark contrast for ${hex} was ${derived.dark.minContrast.toFixed(2)}`
    );
    assert.ok(derived.css.includes(':root[data-palette="custom"]'));
    assert.ok(derived.css.includes('.dark[data-palette="custom"]'));
  }
  assert.equal(deriveCustomPalette("red;background:url(x)", "#000000", "#ffffff"), null);
  assert.equal(deriveCustomPalette("#dc2626", "#f59e0b", "#16a34a")?.warnings.nearDestructive, true);

  const customRow = makeRow({
    season_id: 101,
    season_key: "valentine",
    palette_key: "custom",
    custom_primary_hex: "#db2777",
    custom_via_hex: "#f43f5e",
    custom_to_hex: "#fb7185",
    motif_key: null,
    is_pinned: true,
  });
  const resolvedCustom = resolveActiveSeason([customRow], new Date("2026-02-14T04:00:00Z"));
  assert.equal(resolvedCustom?.paletteKey, "custom");
  assert.equal(resolvedCustom?.motifKey, null);
  assert.ok(resolvedCustom?.customCss?.includes("--primary:"));

  // Schema checks for custom palette & banner_scope
  assert.equal(
    seasonUpsertSchema.safeParse({ ...validInput, palette_key: "custom" }).success,
    false,
    "Custom palette without hex colors must fail"
  );
  assert.equal(
    seasonUpsertSchema.safeParse({
      ...validInput,
      palette_key: "custom",
      custom_primary_hex: "#0f766e",
      custom_via_hex: "#06b6d4",
      custom_to_hex: "#6366f1",
      banner_scope: "public",
    }).success,
    true
  );
  assert.equal(
    seasonUpsertSchema.safeParse({ ...validInput, banner_scope: "admin" }).success,
    false,
    "Invalid banner_scope must fail"
  );

  // 13. Configurable visual motifs (templates, partial overrides, emoji sanitization, UUID asset guard)
  for (const tpl of EXTENDED_MOTIF_TEMPLATES) {
    const resolved = resolveMotifConfig("custom", tpl, null);
    assert.ok(resolved, `Template "${tpl}" must resolve`);
    assert.equal(resolved.background.enabled, true);
  }
  assert.equal(
    resolveMotifConfig("christmas", "none", null),
    null,
    'Explicit motif_key="none" must disable visual motif even on preset palette'
  );
  const partialMerged = resolveMotifConfig("christmas", "christmas", {
    background: { shape: "hearts", motion: "rise", density: "lively", useSeasonColors: true },
    logo: { enabled: false },
  });
  assert.equal(partialMerged?.background.shape, "hearts");
  assert.equal(partialMerged?.background.motion, "rise");
  assert.equal(partialMerged?.logo.enabled, false);
  assert.equal(partialMerged?.sidebar.trim, "string_lights", "Unspecified fields fall back to template");

  assert.deepEqual(
    parseEmojiList("🏮, ✨  🧧 🎉 <script>"),
    ["🏮", "✨", "🧧"],
    "Emoji list is capped at 3 safe tokens"
  );
  assert.equal(formatMotifAssetUrl("https://evil.com/x.png"), null);
  assert.equal(
    formatMotifAssetUrl("123e4567-e89b-12d3-a456-426614174000"),
    "/api/assets/123e4567-e89b-12d3-a456-426614174000"
  );

  const validMotifPayload = cloneMotifTemplate("lunar");
  validMotifPayload.logo.accessory = "upload";
  validMotifPayload.logo.assetId = "123e4567-e89b-12d3-a456-426614174000";
  assert.equal(
    seasonUpsertSchema.safeParse({
      ...validInput,
      motif_key: "lunar",
      motif_config: validMotifPayload,
    }).success,
    true,
    "Valid extended motif_key + motif_config with UUID assetId must pass"
  );
  const badAssetPayload = cloneMotifTemplate("lunar");
  badAssetPayload.logo.accessory = "upload";
  badAssetPayload.logo.assetId = "https://evil.com/x.svg";
  assert.equal(
    seasonUpsertSchema.safeParse({
      ...validInput,
      motif_key: "custom",
      motif_config: badAssetPayload,
    }).success,
    false,
    "Non-UUID sticker assetId must fail Zod validation"
  );

  // 14. Expired one-off status & cross-year overlap handling
  const pastOneOff: AdminSeasonRecord = {
    ...makeRow({
      season_id: 201,
      season_key: "past-event",
      palette_key: "labor",
      start_date: "2025-05-01",
      end_date: "2025-05-10",
      recurs_yearly: false,
      is_active: true,
    }),
    created_by_user_id: null,
    updated_by_user_id: null,
    updated_by_name: null,
  };
  const nowCheck = new Date("2026-12-22T04:00:00Z");
  assert.equal(isSeasonExpired(pastOneOff, nowCheck), true, "Past one-off season must be expired");
  assert.equal(
    getSeasonStatus(pastOneOff, null, nowCheck),
    "expired",
    "Active past one-off season must report status 'expired'"
  );
  assert.equal(
    buildOverlapWarnings([pastOneOff, adminLabor], nowCheck).size,
    0,
    "Expired one-off seasons must not generate overlap warnings"
  );

  const crossYearOneOff: AdminSeasonRecord = {
    ...makeRow({
      season_id: 202,
      season_key: "holiday-2026",
      palette_key: "newyear",
      start_date: "2026-12-20",
      end_date: "2027-01-05",
      recurs_yearly: false,
      is_active: true,
    }),
    created_by_user_id: null,
    updated_by_user_id: null,
    updated_by_name: null,
  };
  const yearlyNewYear: AdminSeasonRecord = {
    ...makeRow({
      season_id: 203,
      season_key: "new-year-yearly",
      palette_key: "newyear",
      start_date: "2000-01-01",
      end_date: "2000-01-03",
      recurs_yearly: true,
      is_active: true,
    }),
    created_by_user_id: null,
    updated_by_user_id: null,
    updated_by_name: null,
  };
  assert.equal(
    seasonsOverlap(crossYearOneOff, yearlyNewYear),
    true,
    "Cross-year one-off season must detect overlap with yearly Jan season"
  );

  // 15. Signed admin preview token (valid, wrong secret, tampered, expired)
  const testSecret = "unit-test-secret-with-at-least-32-chars!!";
  const baseMs = Date.parse("2026-12-22T00:00:00Z");
  const signedToken = signPreviewTokenWithSecret("lunar-2027", testSecret, 3600, baseMs);
  assert.equal(
    verifyPreviewTokenWithSecret(signedToken, testSecret, baseMs + 1000),
    "lunar-2027",
    "Valid signed preview token must verify"
  );
  assert.equal(
    verifyPreviewTokenWithSecret(signedToken, "different-secret-32-characters-long!!", baseMs + 1000),
    null,
    "Preview token with wrong secret must fail"
  );
  assert.equal(
    verifyPreviewTokenWithSecret(signedToken.replace("lunar-2027", "christmas"), testSecret, baseMs + 1000),
    null,
    "Tampered preview token must fail"
  );
  assert.equal(
    verifyPreviewTokenWithSecret(signedToken, testSecret, baseMs + 3601_000),
    null,
    "Expired preview token must fail"
  );
  assert.equal(
    resolveActiveSeason([draftBanner], new Date("2026-07-01T04:00:00Z"), {
      previewKey: "custom-holiday",
      includeInactive: true,
    })?.isPreview,
    true,
    "Previewed season must carry isPreview=true"
  );
  assert.equal(
    resolveActiveSeason([christmas], new Date("2026-12-10T04:00:00Z"))?.isPreview,
    false,
    "Normal scheduled season must carry isPreview=false"
  );

  // 16. Backward-compatible ThemeSettings parsing for seasonalDecor
  const legacyParsed = safeParseSettings(
    JSON.stringify({
      accent: "blue",
      radiusRem: 0.75,
      density: "comfortable",
      seasonalColors: true,
    })
  );
  assert.equal(
    legacyParsed?.seasonalDecor,
    true,
    "Legacy stored ThemeSettings without seasonalDecor must default to true"
  );
  const colorsOnlyParsed = safeParseSettings(
    JSON.stringify({
      accent: "blue",
      radiusRem: 0.75,
      density: "compact",
      seasonalColors: true,
      seasonalDecor: false,
    })
  );
  assert.equal(colorsOnlyParsed?.seasonalColors, true);
  assert.equal(colorsOnlyParsed?.seasonalDecor, false);

  console.log(
    `All site-season tests passed (${PRESET_PALETTE_KEYS.length} presets + ${EXTENDED_MOTIF_TEMPLATES.length} motif templates + custom color engine + pin override + signed preview + expired/overlap + schema + dynamic element CSS).`
  );
}

runTests();
