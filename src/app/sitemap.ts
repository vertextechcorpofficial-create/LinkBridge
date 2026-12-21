import type { MetadataRoute } from "next";
import { directusSettled } from "@/lib/server/directus";
import { TtlLruCache } from "@/lib/server/ttl-lru-cache";
import { resolveSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

const globalForSitemapCache = globalThis as typeof globalThis & {
  __linkbridgeSitemapCache?: TtlLruCache<MetadataRoute.Sitemap>;
};

const sitemapCache =
  globalForSitemapCache.__linkbridgeSitemapCache ??
  (globalForSitemapCache.__linkbridgeSitemapCache = new TtlLruCache<MetadataRoute.Sitemap>({
    maxEntries: 2,
    defaultTtlMs: 5 * 60 * 1000,
  }));

function toValidDate(value: unknown): Date | undefined {
  if (typeof value !== "string" && typeof value !== "number") return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = resolveSiteUrl();

  return sitemapCache.getOrLoad(`sitemap:${siteUrl}`, async () => {
    const entries: MetadataRoute.Sitemap = [
      {
        url: `${siteUrl}/`,
        changeFrequency: "daily",
        priority: 1.0,
      },
      {
        url: `${siteUrl}/find-jobs`,
        changeFrequency: "daily",
        priority: 0.9,
      },
      {
        url: `${siteUrl}/companies`,
        changeFrequency: "daily",
        priority: 0.9,
      },
      {
        url: `${siteUrl}/how-it-works`,
        changeFrequency: "weekly",
        priority: 0.8,
      },
      {
        url: `${siteUrl}/career-advice`,
        changeFrequency: "daily",
        priority: 0.8,
      },
      {
        url: `${siteUrl}/about-us`,
        changeFrequency: "monthly",
        priority: 0.7,
      },
      {
        url: `${siteUrl}/contact-us`,
        changeFrequency: "monthly",
        priority: 0.7,
      },
      {
        url: `${siteUrl}/privacy-policy`,
        changeFrequency: "yearly",
        priority: 0.3,
      },
      {
        url: `${siteUrl}/terms-of-service`,
        changeFrequency: "yearly",
        priority: 0.3,
      },
    ];

    try {
      const [companiesRes, articlesRes] = await Promise.all([
        directusSettled<{
          data?: Array<{
            company_code?: string | null;
            updated_at?: string | null;
            created_at?: string | null;
          }>;
        }>("/items/vs_company", {
          query:
            "filter[verification_status][_eq]=VERIFIED&filter[is_public][_eq]=1&filter[is_active][_eq]=1&fields=company_code,updated_at,created_at&limit=500",
          cache: "no-store",
        }),
        directusSettled<{
          data?: Array<{
            slug?: string | null;
            updated_at?: string | null;
            published_at?: string | null;
            created_at?: string | null;
          }>;
        }>("/items/vs_career_articles", {
          query:
            "filter[status][_eq]=PUBLISHED&fields=slug,updated_at,published_at,created_at&limit=500",
          cache: "no-store",
        }),
      ]);

      if (companiesRes.ok && Array.isArray(companiesRes.data?.data)) {
        for (const company of companiesRes.data.data) {
          const code = typeof company.company_code === "string" ? company.company_code.trim() : "";
          if (!code) continue;
          const lastModified = toValidDate(company.updated_at ?? company.created_at);
          entries.push({
            url: `${siteUrl}/companies/${encodeURIComponent(code)}`,
            ...(lastModified ? { lastModified } : {}),
            changeFrequency: "weekly",
            priority: 0.6,
          });
        }
      }

      if (articlesRes.ok && Array.isArray(articlesRes.data?.data)) {
        for (const article of articlesRes.data.data) {
          const slug = typeof article.slug === "string" ? article.slug.trim() : "";
          if (!slug) continue;
          const lastModified = toValidDate(
            article.updated_at ?? article.published_at ?? article.created_at
          );
          entries.push({
            url: `${siteUrl}/career-advice/${encodeURIComponent(slug)}`,
            ...(lastModified ? { lastModified } : {}),
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }
      }
    } catch {
      // Fall back gracefully to static public entries if Directus is unreachable
    }

    const deduped = new Map<string, MetadataRoute.Sitemap[number]>();
    for (const entry of entries) {
      if (!deduped.has(entry.url)) {
        deduped.set(entry.url, entry);
      }
    }
    return Array.from(deduped.values());
  });
}
