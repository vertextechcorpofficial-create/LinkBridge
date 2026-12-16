// src/modules/public/site-season/custom-palette.ts
// Pure hex -> WCAG AA HSL palette generator for admin-defined custom themes.
// Zero Node/Next imports so both server rendering and the Admin form modal share it.

export const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR_RE.test(value.trim());
}

type Triplet = [number, number, number];
type Rgb = [number, number, number];

// Base surface tokens mirrored from src/app/globals.css
const SURFACES = {
  light: { bg: [220, 50, 98] as Triplet, card: [0, 0, 100] as Triplet, sidebar: [240, 6, 97.5] as Triplet },
  dark: { bg: [224, 52, 5.5] as Triplet, card: [224, 40, 9.5] as Triplet, sidebar: [224, 45, 7] as Triplet },
};
const WHITE: Triplet = [0, 0, 100];
const INK: Triplet = [240, 6, 10];
const DESTRUCTIVE_HUE = 0;

export function hexToHsl(hex: string): Triplet {
  const clean = hex.trim().replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;

  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) h = ((b - r) / d + 2) * 60;
    else h = ((r - g) / d + 4) * 60;
  }

  return [Math.round(h) % 360, Math.round(s * 100), Math.round(l * 100)];
}

function hslToRgb([h, s, l]: Triplet): Rgb {
  const sn = s / 100;
  const ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return ln - a * Math.max(-1, Math.min(k - 3, Math.min(9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
}

function luminance([r, g, b]: Rgb): number {
  const lin = (v: number) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRgb(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function compositeOver(top: Triplet, base: Triplet, alpha: number): Rgb {
  const t = hslToRgb(top);
  const b = hslToRgb(base);
  return [
    t[0] * alpha + b[0] * (1 - alpha),
    t[1] * alpha + b[1] * (1 - alpha),
    t[2] * alpha + b[2] * (1 - alpha),
  ];
}

function evaluatePrimary(mode: "light" | "dark", p: Triplet) {
  const surf = SURFACES[mode];
  const rgb = hslToRgb(p);
  const whiteR = contrastRgb(hslToRgb(WHITE), rgb);
  const inkR = contrastRgb(hslToRgb(INK), rgb);
  const fg = whiteR >= inkR ? WHITE : INK;
  const fgRatio = Math.max(whiteR, inkR);
  const bgRatio = contrastRgb(rgb, hslToRgb(surf.bg));
  const bannerRatio = contrastRgb(rgb, compositeOver(p, surf.bg, 0.1));
  const cardRatio = contrastRgb(rgb, hslToRgb(surf.card));
  const sidebarRatio = contrastRgb(rgb, hslToRgb(surf.sidebar));
  const minRatio = Math.min(fgRatio, bgRatio, bannerRatio, cardRatio, sidebarRatio);
  return { fg, minRatio, passes: minRatio >= 4.5 };
}

/** Finds the closest lightness to the admin's chosen L that meets WCAG AA (4.5:1) on every surface. */
function tunePrimaryLightness(mode: "light" | "dark", [h, s, targetL]: Triplet) {
  let best = { l: targetL, ...evaluatePrimary(mode, [h, s, targetL]) };
  if (best.passes) return { triplet: [h, s, targetL] as Triplet, ...best };

  let bestPassing: { l: number; fg: Triplet; minRatio: number; passes: boolean } | null = null;
  for (let l = 10; l <= 88; l++) {
    const res = evaluatePrimary(mode, [h, s, l]);
    if (res.passes) {
      if (!bestPassing || Math.abs(l - targetL) < Math.abs(bestPassing.l - targetL)) {
        bestPassing = { l, ...res };
      }
    }
    if (res.minRatio > best.minRatio) {
      best = { l, ...res };
    }
  }
  const chosen = bestPassing ?? best;
  return { triplet: [h, s, chosen.l] as Triplet, ...chosen };
}

function tuneAccent(mode: "light" | "dark", [h, s, targetL]: Triplet): Triplet {
  const bgRgb = hslToRgb(SURFACES[mode].bg);
  if (contrastRgb(hslToRgb([h, s, targetL]), bgRgb) >= 3) return [h, s, targetL];
  let bestL = targetL;
  let bestDist = Infinity;
  for (let l = 15; l <= 85; l++) {
    if (contrastRgb(hslToRgb([h, s, l]), bgRgb) >= 3) {
      const dist = Math.abs(l - targetL);
      if (dist < bestDist) {
        bestDist = dist;
        bestL = l;
      }
    }
  }
  return [h, s, bestL];
}

function fmt([h, s, l]: Triplet): string {
  return `${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%`;
}

export interface CustomPaletteResult {
  light: {
    primary: string;
    primaryForeground: string;
    via: string;
    to: string;
    minContrast: number;
  };
  dark: {
    primary: string;
    primaryForeground: string;
    via: string;
    to: string;
    minContrast: number;
  };
  warnings: {
    nearDestructive: boolean;
    lightAdjusted: boolean;
    darkAdjusted: boolean;
  };
  css: string;
}

/**
 * Derives WCAG AA light & dark tokens and a sanitized CSS block from 3 #RRGGBB hex colors.
 * Returns null if any hex input is malformed.
 */
export function deriveCustomPalette(
  primaryHex: string,
  viaHex: string,
  toHex: string
): CustomPaletteResult | null {
  if (!isHexColor(primaryHex) || !isHexColor(viaHex) || !isHexColor(toHex)) {
    return null;
  }

  const pHsl = hexToHsl(primaryHex);
  const vHsl = hexToHsl(viaHex);
  const tHsl = hexToHsl(toHex);

  const hueDiff = Math.abs(pHsl[0] - DESTRUCTIVE_HUE);
  const hueDist = Math.min(hueDiff, 360 - hueDiff);
  // Low saturation grays (s < 25%) never read as destructive red.
  const nearDestructive = pHsl[1] >= 25 && hueDist < 40;

  const lightP = tunePrimaryLightness("light", pHsl);
  const darkP = tunePrimaryLightness("dark", [pHsl[0], pHsl[1], Math.max(pHsl[2], 54)]);

  const lightVia = tuneAccent("light", vHsl);
  const lightTo = tuneAccent("light", tHsl);
  const darkVia = tuneAccent("dark", [vHsl[0], vHsl[1], Math.max(vHsl[2], 52)]);
  const darkTo = tuneAccent("dark", [tHsl[0], tHsl[1], Math.max(tHsl[2], 52)]);

  const lp = fmt(lightP.triplet);
  const lfg = fmt(lightP.fg);
  const dp = fmt(darkP.triplet);
  const dfg = fmt(darkP.fg);

  const lv = `hsl(${fmt(lightVia)})`;
  const lt = `hsl(${fmt(lightTo)})`;
  const dv = `hsl(${fmt(darkVia)})`;
  const dt = `hsl(${fmt(darkTo)})`;

  // Strictly numeric HSL triplets only — zero raw user strings enter the stylesheet.
  const css = [
    `:root[data-palette="custom"]{`,
    `--primary:${lp};--primary-foreground:${lfg};--ring:${lp};`,
    `--sidebar-primary:${lp};--sidebar-primary-foreground:${lfg};--sidebar-ring:${lp};`,
    `--season-glow:hsl(${lp} / 0.14);--season-via:${lv};--season-to:${lt};`,
    `}`,
    `.dark[data-palette="custom"]{`,
    `--primary:${dp};--primary-foreground:${dfg};--ring:${dp};`,
    `--sidebar-primary:${dp};--sidebar-primary-foreground:${dfg};--sidebar-ring:${dp};`,
    `--season-glow:hsl(${dp} / 0.20);--season-via:${dv};--season-to:${dt};`,
    `}`,
  ].join("");

  return {
    light: {
      primary: lp,
      primaryForeground: lfg,
      via: lv,
      to: lt,
      minContrast: lightP.minRatio,
    },
    dark: {
      primary: dp,
      primaryForeground: dfg,
      via: dv,
      to: dt,
      minContrast: darkP.minRatio,
    },
    warnings: {
      nearDestructive,
      lightAdjusted: lightP.triplet[2] !== pHsl[2],
      darkAdjusted: darkP.triplet[2] !== pHsl[2],
    },
    css,
  };
}
