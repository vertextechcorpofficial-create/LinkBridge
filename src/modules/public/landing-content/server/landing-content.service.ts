// src/modules/public/landing-content/server/landing-content.service.ts
import { directusSettled } from "@/lib/server/directus";
import { TtlLruCache } from "@/lib/server/ttl-lru-cache";
import { formatAssetUrl } from "@/lib/utils";
import {
  DEFAULT_PAGE_SECTIONS,
  DEFAULT_PUBLIC_FAQS,
  getDefaultRoleGuideSteps,
} from "../defaults";
import type {
  AudienceRole,
  FaqPageSlug,
  LandingPagePayload,
  LiveCategoryCard,
  LiveEcosystemStats,
  PublicCareerArticlePreview,
  PublicFaqRecord,
  PublicPageSectionRecord,
  PublicPageSlug,
  PublicPartnerSchool,
  PublicRoleGuideStepRecord,
  RoleGuideKey,
} from "../types";

const CACHE_TTL_MS = 60_000; // 60 seconds
const globalForLandingCache = globalThis as typeof globalThis & {
  __linkbridgeLandingCache?: TtlLruCache<unknown>;
};
const landingCache =
  globalForLandingCache.__linkbridgeLandingCache ??
  (globalForLandingCache.__linkbridgeLandingCache = new TtlLruCache<unknown>({
    maxEntries: 64,
    defaultTtlMs: CACHE_TTL_MS,
  }));

export function invalidateLandingContentCache(): void {
  landingCache.clear();
}

function parseJsonObject(val: unknown): Record<string, unknown> {
  if (!val) return {};
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  return typeof val === "object" && !Array.isArray(val) ? (val as Record<string, unknown>) : {};
}

function parseStringArray(val: unknown): string[] {
  if (!val) return [];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String).filter(Boolean) : [];
    } catch {
      return [];
    }
  }
  return Array.isArray(val) ? val.map(String).filter(Boolean) : [];
}

function toBool(val: unknown, fallback = true): boolean {
  if (val === undefined || val === null) return fallback;
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0;
  if (typeof val === "string") return val !== "0" && val.toLowerCase() !== "false";
  return fallback;
}

// ==========================================
// 1. LIVE ECOSYSTEM METRICS (Directus vs_*)
// ==========================================

export async function getLiveEcosystemStats(): Promise<LiveEcosystemStats> {
  return landingCache.getOrLoad("stats:live", async () => {
    const [jobsRes, companiesRes, schoolsRes, articlesRes] = await Promise.all([
      directusSettled<{ meta?: { filter_count?: number } }>("/items/vs_job_posting", {
        query: "filter[status][_eq]=ACTIVE&limit=0&meta=filter_count",
      }),
      directusSettled<{ meta?: { filter_count?: number } }>("/items/vs_company", {
        query:
          "filter[verification_status][_eq]=VERIFIED&filter[is_public][_eq]=1&filter[is_active][_eq]=1&limit=0&meta=filter_count",
      }),
      directusSettled<{ meta?: { filter_count?: number } }>("/items/vs_school", {
        query:
          "filter[verification_status][_eq]=VERIFIED&filter[is_public][_eq]=1&filter[is_active][_eq]=1&limit=0&meta=filter_count",
      }),
      directusSettled<{ meta?: { filter_count?: number } }>("/items/vs_career_articles", {
        query: "filter[status][_eq]=PUBLISHED&limit=0&meta=filter_count",
      }),
    ]);

    return {
      activeJobs: Number(jobsRes.data?.meta?.filter_count ?? 0) || 0,
      verifiedCompanies: Number(companiesRes.data?.meta?.filter_count ?? 0) || 0,
      partnerSchools: Number(schoolsRes.data?.meta?.filter_count ?? 0) || 0,
      publishedArticles: Number(articlesRes.data?.meta?.filter_count ?? 0) || 0,
    };
  }) as Promise<LiveEcosystemStats>;
}

// ==========================================
// 2. LIVE JOB CATEGORIES (vs_role_category + vs_job_posting)
// ==========================================

interface RawRoleCategory {
  category_id: number;
  category_code: string;
  category_name: string;
  description?: string | null;
}

interface RawActiveJobCat {
  category_id: number | null;
  job_category: string | null;
}

export async function getLiveJobCategories(limit = 6): Promise<LiveCategoryCard[]> {
  return landingCache.getOrLoad(`categories:live:${limit}`, async () => {
    const [catRes, jobsRes] = await Promise.all([
      directusSettled<{ data?: RawRoleCategory[] }>("/items/vs_role_category", {
        query:
          "filter[is_active][_eq]=1&fields=category_id,category_code,category_name,description&sort=category_name&limit=100",
      }),
      directusSettled<{ data?: RawActiveJobCat[] }>("/items/vs_job_posting", {
        query: "filter[status][_eq]=ACTIVE&fields=category_id,job_category&limit=2000",
      }),
    ]);

    const categories = catRes.ok && Array.isArray(catRes.data?.data) ? catRes.data.data : [];
    const activeJobs = jobsRes.ok && Array.isArray(jobsRes.data?.data) ? jobsRes.data.data : [];

    const countById = new Map<number, number>();
    const countByName = new Map<string, number>();

    for (const job of activeJobs) {
      if (job.category_id) {
        countById.set(job.category_id, (countById.get(job.category_id) ?? 0) + 1);
      }
      const rawName = (job.job_category ?? "").trim().toLowerCase();
      if (rawName) {
        countByName.set(rawName, (countByName.get(rawName) ?? 0) + 1);
      }
    }

    if (categories.length > 0) {
      const enriched: LiveCategoryCard[] = categories.map((cat) => {
        const byId = countById.get(cat.category_id) ?? 0;
        const byName = countByName.get(cat.category_name.trim().toLowerCase()) ?? 0;
        return {
          id: cat.category_id,
          name: cat.category_name,
          description: cat.description ?? null,
          code: cat.category_code,
          openRoles: Math.max(byId, byName),
        };
      });

      // Sort by highest active open roles first, then alphabetically
      enriched.sort((a, b) => b.openRoles - a.openRoles || a.name.localeCompare(b.name));
      return enriched.slice(0, limit);
    }

    // Fallback: group directly by job_category strings if vs_role_category is empty
    const directMap = new Map<string, number>();
    for (const job of activeJobs) {
      const name = (job.job_category ?? "").trim();
      if (!name || name.toLowerCase() === "other") continue;
      directMap.set(name, (directMap.get(name) ?? 0) + 1);
    }

    return Array.from(directMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([name, openRoles], idx) => ({
        id: `cat-${idx}`,
        name,
        description: null,
        openRoles,
      }));
  }) as Promise<LiveCategoryCard[]>;
}

// ==========================================
// 3. VERIFIED PUBLIC PARTNER SCHOOLS (vs_school)
// ==========================================

interface RawPublicSchool {
  school_id: number;
  school_name: string;
  school_type: string;
  school_logo_url: string | null;
  city_municipality: string | null;
  province: string | null;
}

export async function getPublicPartnerSchools(limit = 6): Promise<PublicPartnerSchool[]> {
  return landingCache.getOrLoad(`schools:public:${limit}`, async () => {
    const res = await directusSettled<{ data?: RawPublicSchool[] }>("/items/vs_school", {
      query:
        `filter[verification_status][_eq]=VERIFIED&filter[is_public][_eq]=1&filter[is_active][_eq]=1` +
        `&fields=school_id,school_name,school_type,school_logo_url,city_municipality,province` +
        `&sort=-verified_at,school_name&limit=${limit}`,
    });

    if (!res.ok || !Array.isArray(res.data?.data)) return [];

    return res.data.data.map((s) => ({
      schoolId: s.school_id,
      schoolName: s.school_name,
      schoolType: s.school_type || "Institution",
      schoolLogoUrl: formatAssetUrl(s.school_logo_url),
      location: [s.city_municipality, s.province].filter(Boolean).join(", ") || "Philippines",
    }));
  }) as Promise<PublicPartnerSchool[]>;
}

// ==========================================
// 4. LATEST PUBLISHED CAREER ARTICLES (vs_career_articles)
// ==========================================

interface RawPublicArticle {
  article_id: number;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  featured_image_url: string | null;
  author_name: string;
  author_role: string;
  read_time_minutes: number;
  published_at: string | null;
}

export async function getLatestCareerArticles(limit = 3): Promise<PublicCareerArticlePreview[]> {
  return landingCache.getOrLoad(`articles:latest:${limit}`, async () => {
    const res = await directusSettled<{ data?: RawPublicArticle[] }>("/items/vs_career_articles", {
      query:
        `filter[status][_eq]=PUBLISHED&sort=-is_featured,-published_at,-created_at` +
        `&fields=article_id,title,slug,category,excerpt,featured_image_url,author_name,author_role,read_time_minutes,published_at` +
        `&limit=${limit}`,
    });

    if (!res.ok || !Array.isArray(res.data?.data)) return [];

    return res.data.data.map((a) => ({
      articleId: a.article_id,
      title: a.title,
      slug: a.slug,
      category: a.category,
      excerpt: a.excerpt,
      featuredImageUrl: formatAssetUrl(a.featured_image_url) || a.featured_image_url || null,
      authorName: a.author_name || "LinkBridge Editorial",
      authorRole: a.author_role || "Career Specialist",
      readTimeMinutes: Number(a.read_time_minutes) || 5,
      publishedAt: a.published_at || null,
    }));
  }) as Promise<PublicCareerArticlePreview[]>;
}

// ==========================================
// 5. CMS SECTIONS, FAQS, AND ROLE GUIDE STEPS (DB + TYPED FALLBACKS)
// ==========================================

export async function getPageSections(
  pageSlug: PublicPageSlug
): Promise<Record<string, PublicPageSectionRecord>> {
  return landingCache.getOrLoad(`sections:${pageSlug}`, async () => {
    const defaults = DEFAULT_PAGE_SECTIONS[pageSlug] ?? {};
    const merged: Record<string, PublicPageSectionRecord> = {};
    for (const [key, val] of Object.entries(defaults)) {
      merged[key] = { ...val, content_json: { ...val.content_json } };
    }

    const res = await directusSettled<{ data?: Record<string, unknown>[] }>(
      "/items/vs_public_page_section",
      {
        query:
          `filter[page_slug][_eq]=${encodeURIComponent(pageSlug)}` +
          `&filter[status][_eq]=PUBLISHED&filter[deleted_at][_null]=true` +
          `&sort=display_order&limit=50`,
      }
    );

    if (res.ok && Array.isArray(res.data?.data)) {
      for (const row of res.data.data) {
        const key = String(row.section_key || "").trim();
        if (!key) continue;
        const base = merged[key];
        const rowContent = parseJsonObject(row.content_json);
        merged[key] = {
          section_id: Number(row.section_id) || undefined,
          page_slug: pageSlug,
          section_key: key,
          title: row.title !== null && row.title !== undefined ? String(row.title) : base?.title ?? null,
          subtitle:
            row.subtitle !== null && row.subtitle !== undefined ? String(row.subtitle) : base?.subtitle ?? null,
          badge_text:
            row.badge_text !== null && row.badge_text !== undefined
              ? String(row.badge_text)
              : base?.badge_text ?? null,
          content_json: { ...(base?.content_json ?? {}), ...rowContent },
          display_order: Number(row.display_order ?? base?.display_order ?? 0),
          is_visible: toBool(row.is_visible, true),
          status: row.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
          content_version: Number(row.content_version ?? 1),
          updated_at: row.updated_at ? String(row.updated_at) : null,
        };
      }
    }

    return merged;
  }) as Promise<Record<string, PublicPageSectionRecord>>;
}

export async function getPublicFaqsForPage(pageSlug: FaqPageSlug): Promise<PublicFaqRecord[]> {
  return landingCache.getOrLoad(`faqs:${pageSlug}`, async () => {
    const slugs = pageSlug === "all" ? ["all"] : ["all", pageSlug];
    const res = await directusSettled<{ data?: Record<string, unknown>[] }>("/items/vs_public_faq", {
      query:
        `filter[page_slug][_in]=${slugs.map(encodeURIComponent).join(",")}` +
        `&filter[is_active][_eq]=1&filter[deleted_at][_null]=true` +
        `&sort=display_order,faq_id&limit=100`,
    });

    if (res.ok && Array.isArray(res.data?.data) && res.data.data.length > 0) {
      return res.data.data.map((row) => ({
        faq_id: Number(row.faq_id) || undefined,
        page_slug: (String(row.page_slug || "all") as FaqPageSlug) || "all",
        audience_role: (String(row.audience_role || "general") as AudienceRole) || "general",
        question: String(row.question || ""),
        answer: String(row.answer || ""),
        display_order: Number(row.display_order ?? 0),
        is_active: toBool(row.is_active, true),
        updated_at: row.updated_at ? String(row.updated_at) : null,
      }));
    }

    return DEFAULT_PUBLIC_FAQS.filter((f) => f.is_active && slugs.includes(f.page_slug));
  }) as Promise<PublicFaqRecord[]>;
}

export async function getPublicRoleGuideSteps(): Promise<
  Record<RoleGuideKey, PublicRoleGuideStepRecord[]>
> {
  return landingCache.getOrLoad("role-guides:all", async () => {
    const defaults = getDefaultRoleGuideSteps();

    const res = await directusSettled<{ data?: Record<string, unknown>[] }>(
      "/items/vs_public_role_guide_step",
      {
        query:
          "filter[is_active][_eq]=1&filter[deleted_at][_null]=true&sort=role_key,step_number&limit=100",
      }
    );

    if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) {
      return defaults;
    }

    const grouped: Record<RoleGuideKey, PublicRoleGuideStepRecord[]> = {
      employee: [],
      employer: [],
      school: [],
    };

    for (const row of res.data.data) {
      const roleKey = String(row.role_key || "") as RoleGuideKey;
      if (!(roleKey in grouped)) continue;
      grouped[roleKey].push({
        step_id: Number(row.step_id) || undefined,
        role_key: roleKey,
        step_number: Number(row.step_number ?? 1),
        title: String(row.title || ""),
        status_chip: row.status_chip ? String(row.status_chip) : null,
        estimated_time: row.estimated_time ? String(row.estimated_time) : null,
        description: String(row.description || ""),
        outcome: row.outcome ? String(row.outcome) : null,
        requirements: parseStringArray(row.requirements_json),
        cta_label: row.cta_label ? String(row.cta_label) : null,
        cta_route: row.cta_route ? String(row.cta_route) : null,
        illustration_slug: row.illustration_slug ? String(row.illustration_slug) : null,
        illustration_alt: row.illustration_alt ? String(row.illustration_alt) : null,
        is_active: toBool(row.is_active, true),
        updated_at: row.updated_at ? String(row.updated_at) : null,
      });
    }

    // Per-role fallback if an admin only seeded 1 role so far
    (["employee", "employer", "school"] as const).forEach((role) => {
      if (grouped[role].length === 0) {
        grouped[role] = defaults[role];
      }
    });

    return grouped;
  }) as Promise<Record<RoleGuideKey, PublicRoleGuideStepRecord[]>>;
}

export async function getLandingPagePayload(pageSlug: PublicPageSlug): Promise<LandingPagePayload> {
  const faqSlug: FaqPageSlug =
    pageSlug === "home" ||
    pageSlug === "how-it-works" ||
    pageSlug === "contact-us" ||
    pageSlug === "about-us"
      ? pageSlug
      : "all";

  const [sections, faqs, roleSteps, stats] = await Promise.all([
    getPageSections(pageSlug),
    getPublicFaqsForPage(faqSlug),
    pageSlug === "how-it-works" || pageSlug === "home"
      ? getPublicRoleGuideSteps()
      : Promise.resolve(getDefaultRoleGuideSteps()),
    getLiveEcosystemStats(),
  ]);

  return {
    page: pageSlug,
    sections,
    faqs,
    roleSteps,
    stats,
  };
}
