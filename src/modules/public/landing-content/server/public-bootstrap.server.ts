// src/modules/public/landing-content/server/public-bootstrap.server.ts
import { directusSettled } from "@/lib/server/directus";
import { TtlLruCache } from "@/lib/server/ttl-lru-cache";
import { formatAssetUrl } from "@/lib/utils";
import {
  authenticateCookieSession,
  isAdministratorSession,
  isClientSession,
  isFreelancerSession,
  isSchoolAdminSession,
} from "@/lib/authenticated-session";
import type { AuthRole, AuthSessionState } from "@/hooks/useAuthSession";
import type { PlatformCompany } from "@/modules/vos-admin/platform-company/types/platformCompany.types";

const globalForCompanyCache = globalThis as typeof globalThis & {
  __linkbridgePrimaryCompanyCache?: TtlLruCache<PlatformCompany | null>;
};

const companyCache =
  globalForCompanyCache.__linkbridgePrimaryCompanyCache ??
  (globalForCompanyCache.__linkbridgePrimaryCompanyCache = new TtlLruCache<PlatformCompany | null>({
    maxEntries: 4,
    defaultTtlMs: 30_000,
  }));

export function invalidatePrimaryPlatformCompanyCache(): void {
  companyCache.clear();
}

function sanitizeBrandCopy(text: unknown, brandName: string): string | null {
  if (typeof text !== "string" || !text) return null;
  return text
    .replace(/VOS Sync/gi, brandName)
    .replace(/VOS-Sync/gi, brandName)
    .replace(/vosync\.com/gi, "linkbridge.com");
}

function normalizePlatformCompany(raw: Record<string, unknown> | null): PlatformCompany | null {
  if (!raw) return null;
  const meta =
    typeof raw.metadata === "string"
      ? (() => {
          try {
            return JSON.parse(raw.metadata as string);
          } catch {
            return {};
          }
        })()
      : (raw.metadata as Record<string, unknown> | null) || {};

  const brandName =
    (raw.platform_name as string) ||
    (meta.platform_name as string) ||
    (raw.company_name as string) ||
    "LinkBridge";

  return {
    ...raw,
    metadata: meta,
    platform_name: brandName,
    company_name: sanitizeBrandCopy(raw.company_name, brandName) || brandName,
    company_tagline: sanitizeBrandCopy(raw.company_tagline, brandName) || raw.company_tagline,
    company_short_description:
      sanitizeBrandCopy(raw.company_short_description, brandName) ||
      raw.company_short_description,
    company_description:
      sanitizeBrandCopy(raw.company_description, brandName) || raw.company_description,
    company_mission: sanitizeBrandCopy(raw.company_mission, brandName) || raw.company_mission,
    company_vision: sanitizeBrandCopy(raw.company_vision, brandName) || raw.company_vision,
    platform_icon: (raw.platform_icon as string) || (meta.platform_icon as string) || "Briefcase",
    support_hours_days:
      (raw.support_hours_days as string) || (meta.support_hours_days as string) || "Mon–Fri",
    support_hours_time:
      (raw.support_hours_time as string) || (meta.support_hours_time as string) || "8am–5pm",
    support_hours_timezone:
      (raw.support_hours_timezone as string) ||
      (meta.support_hours_timezone as string) ||
      "Philippine Time (PHT)",
    values: Array.isArray(meta.values) ? meta.values.slice(0, 4) : [],
  } as unknown as PlatformCompany;
}

async function fetchCompanyValues(companyId: number): Promise<unknown[] | null> {
  const res = await directusSettled<{ data?: Record<string, unknown>[] }>(
    "/items/vs_platform_company_value",
    {
      query: `filter[company_id][_eq]=${companyId}&filter[is_active][_eq]=1&sort=display_order&limit=4`,
    }
  );
  if (!res.ok || !Array.isArray(res.data?.data) || res.data.data.length === 0) return null;

  return res.data.data.map((v) => ({
    id: v.id,
    company_id: v.company_id,
    title: v.title,
    description: v.description,
    desc: v.description,
    icon_name: v.icon_name,
    icon: v.icon_name,
    color: v.color,
    display_order: v.display_order,
    is_active: true,
    created_at: v.created_at,
    updated_at: v.updated_at,
  }));
}

export async function getPrimaryPlatformCompanyServer(): Promise<PlatformCompany | null> {
  return companyCache.getOrLoad("platform-company:primary", async () => {
    try {
      const primaryRes = await directusSettled<{ data?: Record<string, unknown>[] }>(
        "/items/vs_platform_company",
        { query: "filter[is_primary][_eq]=1&filter[is_active][_eq]=1&limit=1" }
      );

      let rawComp =
        primaryRes.ok && primaryRes.data?.data && primaryRes.data.data.length > 0
          ? primaryRes.data.data[0]
          : null;

      if (!rawComp) {
        const fallbackRes = await directusSettled<{ data?: Record<string, unknown>[] }>(
          "/items/vs_platform_company",
          { query: "filter[is_active][_eq]=1&sort[]=display_order&limit=1" }
        );
        rawComp =
          fallbackRes.ok && fallbackRes.data?.data && fallbackRes.data.data.length > 0
            ? fallbackRes.data.data[0]
            : null;
      }

      if (!rawComp) return null;

      const normalized = normalizePlatformCompany(rawComp);
      if (normalized && rawComp.company_id) {
        const dbValues = await fetchCompanyValues(Number(rawComp.company_id));
        if (dbValues && dbValues.length > 0) {
          normalized.values = dbValues as PlatformCompany["values"];
        }
      }
      return normalized;
    } catch {
      return null;
    }
  });
}

export async function getInitialPublicAuthSession(): Promise<AuthSessionState> {
  const guest: AuthSessionState = {
    authenticated: false,
    role: "guest",
    dashboard: null,
    userId: null,
    companyId: null,
    companyCode: null,
    loading: false,
    isJobSeeker: false,
    isEmployer: false,
    isAdmin: false,
    isSchool: false,
    isGuest: true,
  };

  try {
    const session = await authenticateCookieSession();
    if (!session) return guest;

    const claims = { roleId: session.roleId, roleName: session.roleName };
    let role: AuthRole = "freelancer";
    let dashboard = "/linkbridge/freelancer/dashboard";

    if (isClientSession(claims)) {
      role = "employer";
      dashboard = "/linkbridge/client/dashboard";
    } else if (isAdministratorSession(claims)) {
      role = "admin";
      dashboard = "/linkbridge/admin";
    } else if (isSchoolAdminSession(claims)) {
      role = "school";
      dashboard = "/linkbridge/school-admin";
    } else if (isFreelancerSession(claims)) {
      role = "freelancer";
      dashboard = "/linkbridge/freelancer/dashboard";
    }

    return {
      authenticated: true,
      role,
      dashboard,
      userId: session.userId,
      companyId: null,
      companyCode: null,
      loading: false,
      isJobSeeker: role === "freelancer",
      isEmployer: role === "employer",
      isAdmin: role === "admin",
      isSchool: role === "school",
      isGuest: false,
    };
  } catch {
    return guest;
  }
}

export interface InitialCareerArticle {
  article_id: number;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  featured_image_url?: string | null;
  author_name: string;
  author_role: string;
  read_time_minutes: number;
  is_featured: boolean;
  published_at?: string | null;
  created_at: string;
}

export async function getInitialCareerArticlesServer(limit = 20): Promise<{
  articles: InitialCareerArticle[];
  featuredArticle: InitialCareerArticle | null;
}> {
  try {
    const res = await directusSettled<{ data?: InitialCareerArticle[] }>(
      "/items/vs_career_articles",
      {
        query:
          `filter[status][_eq]=PUBLISHED&sort=-published_at,-created_at&limit=${limit}` +
          `&fields=article_id,title,slug,category,excerpt,featured_image_url,author_name,author_role,read_time_minutes,is_featured,published_at,created_at`,
      }
    );
    if (!res.ok || !Array.isArray(res.data?.data)) {
      return { articles: [], featuredArticle: null };
    }

    const articles: InitialCareerArticle[] = res.data.data.map((art) => ({
      ...art,
      featured_image_url: formatAssetUrl(art.featured_image_url) || art.featured_image_url || null,
      is_featured: Boolean(art.is_featured),
    }));
    const featuredArticle = articles.find((a) => a.is_featured) || articles[0] || null;
    return { articles, featuredArticle };
  } catch {
    return { articles: [], featuredArticle: null };
  }
}
