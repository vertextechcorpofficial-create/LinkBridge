// src/modules/public/landing-content/types.ts
import { z } from "zod";

export const PUBLIC_PAGE_SLUGS = [
  "home",
  "how-it-works",
  "about-us",
  "companies",
  "career-advice",
  "contact-us",
  "find-jobs",
] as const;

export type PublicPageSlug = (typeof PUBLIC_PAGE_SLUGS)[number];

export const FAQ_PAGE_SLUGS = ["all", "home", "how-it-works", "contact-us", "about-us"] as const;
export type FaqPageSlug = (typeof FAQ_PAGE_SLUGS)[number];

export const AUDIENCE_ROLES = ["general", "employee", "employer", "school"] as const;
export type AudienceRole = (typeof AUDIENCE_ROLES)[number];

export const ROLE_GUIDE_KEYS = ["employee", "employer", "school"] as const;
export type RoleGuideKey = (typeof ROLE_GUIDE_KEYS)[number];

export interface PublicPageSectionRecord {
  section_id?: number;
  page_slug: PublicPageSlug;
  section_key: string;
  title: string | null;
  subtitle: string | null;
  badge_text: string | null;
  content_json: Record<string, unknown>;
  display_order: number;
  is_visible: boolean;
  status: "DRAFT" | "PUBLISHED";
  content_version: number;
  updated_at?: string | null;
}

export interface PublicFaqRecord {
  faq_id?: number;
  page_slug: FaqPageSlug;
  audience_role: AudienceRole;
  question: string;
  answer: string;
  display_order: number;
  is_active: boolean;
  updated_at?: string | null;
}

export interface PublicRoleGuideStepRecord {
  step_id?: number;
  role_key: RoleGuideKey;
  step_number: number;
  title: string;
  status_chip: string | null;
  estimated_time: string | null;
  description: string;
  outcome: string | null;
  requirements: string[];
  cta_label: string | null;
  cta_route: string | null;
  illustration_slug: string | null;
  illustration_alt: string | null;
  is_active: boolean;
  updated_at?: string | null;
}

export interface LiveEcosystemStats {
  activeJobs: number;
  verifiedCompanies: number;
  partnerSchools: number;
  publishedArticles: number;
}

export interface LiveCategoryCard {
  id: number | string;
  name: string;
  description: string | null;
  openRoles: number;
  code?: string | null;
}

export interface PublicPartnerSchool {
  schoolId: number;
  schoolName: string;
  schoolType: string;
  schoolLogoUrl: string | null;
  location: string;
}

export interface PublicCareerArticlePreview {
  articleId: number;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  featuredImageUrl: string | null;
  authorName: string;
  authorRole: string;
  readTimeMinutes: number;
  publishedAt: string | null;
}

export interface RoleSpotlightPillar {
  roleKey: RoleGuideKey;
  tabLabel: string;
  badge: string;
  headline: string;
  description: string;
  highlights: string[];
  previewTitle: string;
  previewSubtitle: string;
  previewItems: Array<{
    title: string;
    meta: string;
    status: string;
    tone: "blue" | "emerald" | "amber" | "purple";
  }>;
  primaryCtaLabel: string;
  primaryCtaHref: string;
  secondaryCtaLabel: string;
  secondaryCtaHref: string;
}

export interface MetricDisplayConfig {
  key: keyof LiveEcosystemStats;
  label: string;
  sublabel: string;
  useLiveCount: boolean;
  customValue?: string;
}

export interface WhoWeServePillar {
  roleKey: RoleGuideKey;
  title: string;
  subtitle: string;
  description: string;
  bullets: string[];
  ctaLabel: string;
  ctaHref: string;
}

export const TRUSTED_EMPLOYERS_MODES = ["auto", "pinned_first", "curated"] as const;
export type TrustedEmployersSelectionMode = (typeof TRUSTED_EMPLOYERS_MODES)[number];

export interface TrustedEmployersConfig {
  selectionMode: TrustedEmployersSelectionMode;
  featuredCompanyIds: number[];
  onlyWithActiveJobs: boolean;
  minToAnimate: number;
  minForTwoRows: number;
  maxCompanies: number;
  hideWhenEmpty: boolean;
}

export const DEFAULT_TRUSTED_EMPLOYERS_CONFIG: TrustedEmployersConfig = {
  selectionMode: "auto",
  featuredCompanyIds: [],
  onlyWithActiveJobs: false,
  minToAnimate: 6,
  minForTwoRows: 10,
  maxCompanies: 20,
  hideWhenEmpty: true,
};

export function parseTrustedEmployersConfig(
  contentJson?: Record<string, unknown> | null,
  overrides?: Partial<TrustedEmployersConfig>
): TrustedEmployersConfig {
  const base: TrustedEmployersConfig = {
    ...DEFAULT_TRUSTED_EMPLOYERS_CONFIG,
    ...overrides,
  };
  if (!contentJson || typeof contentJson !== "object") return base;

  const rawMode = contentJson.selectionMode;
  const selectionMode: TrustedEmployersSelectionMode =
    typeof rawMode === "string" &&
    (TRUSTED_EMPLOYERS_MODES as readonly string[]).includes(rawMode)
      ? (rawMode as TrustedEmployersSelectionMode)
      : base.selectionMode;

  const rawIds = contentJson.featuredCompanyIds;
  const seenIds = new Set<number>();
  const featuredCompanyIds: number[] = [];
  if (Array.isArray(rawIds)) {
    for (const item of rawIds) {
      const n = Math.floor(Number(item));
      if (Number.isSafeInteger(n) && n > 0 && !seenIds.has(n)) {
        seenIds.add(n);
        featuredCompanyIds.push(n);
      }
    }
  }

  const clampInt = (val: unknown, fallback: number, min: number, max: number): number => {
    const n = Math.floor(Number(val));
    return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : fallback;
  };

  const minToAnimate = clampInt(contentJson.minToAnimate, base.minToAnimate, 2, 20);
  const minForTwoRows = Math.max(
    minToAnimate + 2,
    clampInt(contentJson.minForTwoRows, base.minForTwoRows, 4, 30)
  );

  return {
    selectionMode,
    featuredCompanyIds,
    onlyWithActiveJobs:
      typeof contentJson.onlyWithActiveJobs === "boolean"
        ? contentJson.onlyWithActiveJobs
        : base.onlyWithActiveJobs,
    minToAnimate,
    minForTwoRows,
    maxCompanies: clampInt(contentJson.maxCompanies, base.maxCompanies, 1, 50),
    hideWhenEmpty:
      typeof contentJson.hideWhenEmpty === "boolean"
        ? contentJson.hideWhenEmpty
        : base.hideWhenEmpty,
  };
}

export function resolveTrustedCompanies<
  T extends { companyId: number; companyName: string; activeJobs: number },
>(companies: T[], config?: Partial<TrustedEmployersConfig>): T[] {
  const effective: TrustedEmployersConfig = {
    ...DEFAULT_TRUSTED_EMPLOYERS_CONFIG,
    ...config,
  };

  const uniqueMap = new Map<number, T>();
  for (const company of companies) {
    if (!uniqueMap.has(company.companyId)) {
      uniqueMap.set(company.companyId, company);
    }
  }

  let eligible = Array.from(uniqueMap.values());
  if (effective.onlyWithActiveJobs) {
    eligible = eligible.filter((c) => c.activeJobs > 0);
  }

  const eligibleById = new Map<number, T>(eligible.map((c) => [c.companyId, c]));
  const sortAuto = (list: T[]) =>
    [...list].sort(
      (a, b) =>
        b.activeJobs - a.activeJobs ||
        a.companyName.localeCompare(b.companyName)
    );

  const maxItems = Math.min(Math.max(Math.floor(effective.maxCompanies) || 20, 1), 50);

  if (effective.selectionMode === "curated") {
    const curated: T[] = [];
    for (const id of effective.featuredCompanyIds) {
      const match = eligibleById.get(id);
      if (match) curated.push(match);
    }
    return curated.slice(0, maxItems);
  }

  if (effective.selectionMode === "pinned_first" && effective.featuredCompanyIds.length > 0) {
    const pinned: T[] = [];
    const pinnedSet = new Set<number>();
    for (const id of effective.featuredCompanyIds) {
      const match = eligibleById.get(id);
      if (match && !pinnedSet.has(id)) {
        pinned.push(match);
        pinnedSet.add(id);
      }
    }
    const rest = sortAuto(eligible.filter((c) => !pinnedSet.has(c.companyId)));
    return [...pinned, ...rest].slice(0, maxItems);
  }

  return sortAuto(eligible).slice(0, maxItems);
}

export const FEATURED_JOBS_MODES = ["auto", "pinned_first", "curated"] as const;
export type FeaturedJobsSelectionMode = (typeof FEATURED_JOBS_MODES)[number];

export interface HeroFloatingJobsConfig {
  showFloatingJobs: boolean;
  selectionMode: FeaturedJobsSelectionMode;
  featuredJobIds: number[];
  maxFloatingJobs: number;
  showPostedDate: boolean;
  showCompany: boolean;
  showSalary: boolean;
}

export const DEFAULT_HERO_FLOATING_JOBS_CONFIG: HeroFloatingJobsConfig = {
  showFloatingJobs: true,
  selectionMode: "auto",
  featuredJobIds: [],
  maxFloatingJobs: 3,
  showPostedDate: true,
  showCompany: true,
  showSalary: true,
};

export interface FeaturedJobsShowcaseConfig {
  selectionMode: FeaturedJobsSelectionMode;
  featuredJobIds: number[];
  maxJobs: number;
  showPostedDate: boolean;
  showSalary: boolean;
  showSkills: boolean;
}

export const DEFAULT_FEATURED_JOBS_SHOWCASE_CONFIG: FeaturedJobsShowcaseConfig = {
  selectionMode: "auto",
  featuredJobIds: [],
  maxJobs: 6,
  showPostedDate: true,
  showSalary: true,
  showSkills: true,
};

function parsePositiveIdList(rawIds: unknown): number[] {
  if (!Array.isArray(rawIds)) return [];
  const seen = new Set<number>();
  const list: number[] = [];
  for (const item of rawIds) {
    const n = Math.floor(Number(item));
    if (Number.isSafeInteger(n) && n > 0 && !seen.has(n)) {
      seen.add(n);
      list.push(n);
    }
  }
  return list;
}

export function parseHeroFloatingJobsConfig(
  contentJson?: Record<string, unknown> | null
): HeroFloatingJobsConfig {
  if (!contentJson || typeof contentJson !== "object") {
    return { ...DEFAULT_HERO_FLOATING_JOBS_CONFIG };
  }

  const rawMode = contentJson.floatingJobsMode;
  const selectionMode: FeaturedJobsSelectionMode =
    typeof rawMode === "string" &&
    (FEATURED_JOBS_MODES as readonly string[]).includes(rawMode)
      ? (rawMode as FeaturedJobsSelectionMode)
      : DEFAULT_HERO_FLOATING_JOBS_CONFIG.selectionMode;

  const rawMax = Math.floor(Number(contentJson.maxFloatingJobs));
  const maxFloatingJobs = Number.isFinite(rawMax)
    ? Math.min(Math.max(rawMax, 1), 3)
    : DEFAULT_HERO_FLOATING_JOBS_CONFIG.maxFloatingJobs;

  return {
    showFloatingJobs:
      typeof contentJson.showFloatingJobs === "boolean"
        ? contentJson.showFloatingJobs
        : DEFAULT_HERO_FLOATING_JOBS_CONFIG.showFloatingJobs,
    selectionMode,
    featuredJobIds: parsePositiveIdList(contentJson.floatingJobIds),
    maxFloatingJobs,
    showPostedDate:
      typeof contentJson.showFloatingPostedDate === "boolean"
        ? contentJson.showFloatingPostedDate
        : DEFAULT_HERO_FLOATING_JOBS_CONFIG.showPostedDate,
    showCompany:
      typeof contentJson.showFloatingCompany === "boolean"
        ? contentJson.showFloatingCompany
        : DEFAULT_HERO_FLOATING_JOBS_CONFIG.showCompany,
    showSalary:
      typeof contentJson.showFloatingSalary === "boolean"
        ? contentJson.showFloatingSalary
        : DEFAULT_HERO_FLOATING_JOBS_CONFIG.showSalary,
  };
}

export function parseFeaturedJobsShowcaseConfig(
  contentJson?: Record<string, unknown> | null
): FeaturedJobsShowcaseConfig {
  if (!contentJson || typeof contentJson !== "object") {
    return { ...DEFAULT_FEATURED_JOBS_SHOWCASE_CONFIG };
  }

  const rawMode = contentJson.selectionMode;
  const selectionMode: FeaturedJobsSelectionMode =
    typeof rawMode === "string" &&
    (FEATURED_JOBS_MODES as readonly string[]).includes(rawMode)
      ? (rawMode as FeaturedJobsSelectionMode)
      : DEFAULT_FEATURED_JOBS_SHOWCASE_CONFIG.selectionMode;

  const rawMax = Math.floor(Number(contentJson.maxJobs));
  const maxJobs = Number.isFinite(rawMax)
    ? Math.min(Math.max(rawMax, 1), 12)
    : DEFAULT_FEATURED_JOBS_SHOWCASE_CONFIG.maxJobs;

  return {
    selectionMode,
    featuredJobIds: parsePositiveIdList(contentJson.featuredJobIds),
    maxJobs,
    showPostedDate:
      typeof contentJson.showPostedDate === "boolean"
        ? contentJson.showPostedDate
        : DEFAULT_FEATURED_JOBS_SHOWCASE_CONFIG.showPostedDate,
    showSalary:
      typeof contentJson.showSalary === "boolean"
        ? contentJson.showSalary
        : DEFAULT_FEATURED_JOBS_SHOWCASE_CONFIG.showSalary,
    showSkills:
      typeof contentJson.showSkills === "boolean"
        ? contentJson.showSkills
        : DEFAULT_FEATURED_JOBS_SHOWCASE_CONFIG.showSkills,
  };
}

export function resolveFeaturedJobs<T extends { id: number; createdAtMs?: number }>(
  jobs: T[],
  config: {
    selectionMode: FeaturedJobsSelectionMode;
    featuredJobIds: number[];
    maxJobs: number;
  }
): T[] {
  const uniqueMap = new Map<number, T>();
  for (const job of jobs) {
    if (!uniqueMap.has(job.id)) {
      uniqueMap.set(job.id, job);
    }
  }

  const eligible = Array.from(uniqueMap.values());
  const sortAuto = (list: T[]) =>
    [...list].sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));

  const maxItems = Math.min(Math.max(Math.floor(config.maxJobs) || 6, 1), 24);

  if (config.selectionMode === "curated") {
    const curated: T[] = [];
    for (const id of config.featuredJobIds) {
      const match = uniqueMap.get(id);
      if (match) curated.push(match);
    }
    return curated.slice(0, maxItems);
  }

  if (config.selectionMode === "pinned_first" && config.featuredJobIds.length > 0) {
    const pinned: T[] = [];
    const pinnedSet = new Set<number>();
    for (const id of config.featuredJobIds) {
      const match = uniqueMap.get(id);
      if (match && !pinnedSet.has(id)) {
        pinned.push(match);
        pinnedSet.add(id);
      }
    }
    const rest = sortAuto(eligible.filter((j) => !pinnedSet.has(j.id)));
    return [...pinned, ...rest].slice(0, maxItems);
  }

  return sortAuto(eligible).slice(0, maxItems);
}

export interface LandingPagePayload {
  page: PublicPageSlug;
  sections: Record<string, PublicPageSectionRecord>;
  faqs: PublicFaqRecord[];
  roleSteps: Record<RoleGuideKey, PublicRoleGuideStepRecord[]>;
  stats: LiveEcosystemStats;
}

// ==========================================
// ZOD VALIDATION SCHEMAS (ADMIN MUTATIONS)
// ==========================================

export const publicPageSectionUpsertSchema = z.object({
  page_slug: z.enum(PUBLIC_PAGE_SLUGS),
  section_key: z
    .string()
    .trim()
    .min(1, "Section key is required.")
    .max(64)
    .regex(/^[a-z0-9_-]+$/i, "Section key may only contain letters, numbers, underscores, and hyphens."),
  title: z.string().trim().max(200).nullable().optional(),
  subtitle: z.string().trim().max(2000).nullable().optional(),
  badge_text: z.string().trim().max(100).nullable().optional(),
  content_json: z.record(z.string(), z.unknown()).default({}),
  display_order: z.number().int().min(0).max(999).default(0),
  is_visible: z.boolean().default(true),
  status: z.enum(["DRAFT", "PUBLISHED"]).default("PUBLISHED"),
  expected_version: z.number().int().positive().optional(),
});

export const publicFaqUpsertSchema = z.object({
  page_slug: z.enum(FAQ_PAGE_SLUGS).default("all"),
  audience_role: z.enum(AUDIENCE_ROLES).default("general"),
  question: z.string().trim().min(5, "Question must be at least 5 characters.").max(300),
  answer: z.string().trim().min(10, "Answer must be at least 10 characters.").max(3000),
  display_order: z.number().int().min(0).max(999).default(0),
  is_active: z.boolean().default(true),
});

export const publicRoleGuideStepUpsertSchema = z.object({
  role_key: z.enum(ROLE_GUIDE_KEYS),
  step_number: z.number().int().min(1).max(20),
  title: z.string().trim().min(2, "Title is required.").max(160),
  status_chip: z.string().trim().max(80).nullable().optional(),
  estimated_time: z.string().trim().max(80).nullable().optional(),
  description: z.string().trim().min(5, "Description is required.").max(2000),
  outcome: z.string().trim().max(1000).nullable().optional(),
  requirements: z.array(z.string().trim().min(1).max(240)).max(12).default([]),
  cta_label: z.string().trim().max(100).nullable().optional(),
  cta_route: z
    .string()
    .trim()
    .max(255)
    .refine((val) => !val || val.startsWith("/") || val.startsWith("https://"), {
      message: "Route must be an internal path starting with / or an https:// URL.",
    })
    .nullable()
    .optional(),
  illustration_slug: z.string().trim().max(80).nullable().optional(),
  illustration_alt: z.string().trim().max(200).nullable().optional(),
  is_active: z.boolean().default(true),
});
