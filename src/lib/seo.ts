// src/lib/seo.ts
export const DEFAULT_SITE_URL = "https://linkbridge.ph";
export const SITE_NAME = "LinkBridge";

/**
 * Resolves the canonical public origin for metadata, canonical links, JSON-LD,
 * robots.txt, and sitemap.xml. Never emits localhost or invalid origins.
 */
export function resolveSiteUrl(): string {
  const raw = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    DEFAULT_SITE_URL
  )
    .split("#")[0]
    .trim()
    .replace(/\/+$/, "");

  try {
    const parsed = new URL(raw);
    const hostname = parsed.hostname.toLowerCase();
    if (
      (parsed.protocol !== "http:" && parsed.protocol !== "https:") ||
      hostname === "localhost" ||
      hostname === "127.0.0.1"
    ) {
      return DEFAULT_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

export function resolveMetadataBase(): URL {
  return new URL(resolveSiteUrl());
}

/**
 * Safely serializes JSON-LD payloads for inline <script type="application/ld+json">.
 */
export function serializeJsonLd(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
