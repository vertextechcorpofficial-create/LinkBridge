// src/app/(public)/page.tsx
import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import {
  MapPin,
  ChevronRight,
  ArrowRight,
  Megaphone,
  PenTool,
  Database,
  HeartPulse,
  Code2,
  TrendingUp,
  Briefcase,
  Layers,
  ShieldCheck,
  Laptop,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  StaggerContainer,
  StaggerChild,
} from "@/components/shared/MotionContainer";
import {
  GlassSpotlightCard,
  ParallaxDepth,
  ParallaxHeroStage,
  ScrollProgressBeam,
} from "@/components/public/ParallaxMotion";
import { LandingCTA, type LandingCTAConfig } from "@/components/public/LandingCTA";
import { HomeSearchBar } from "@/components/public/HomeSearchBar";
import { EcosystemStatsStrip } from "@/components/public/EcosystemStatsStrip";
import { EcosystemSpotlight } from "@/components/public/EcosystemSpotlight";
import {
  VerifiedNetworkShowcase,
  type VerifiedNetworkConfig,
} from "@/components/public/VerifiedNetworkShowcase";
import {
  LatestCareerAdviceSection,
  type LatestCareerAdviceConfig,
} from "@/components/public/LatestCareerAdviceSection";
import { UpcomingPlatformFairsSection } from "@/components/public/UpcomingPlatformFairsSection";
import { PublicFaqAccordion } from "@/components/public/PublicFaqAccordion";
import { HeroBackdrop, HeroFloatingJobs } from "@/components/public/HeroDecor";
import { cn, formatImageAssetUrl, formatJobType } from "@/lib/utils";
import { getPublicJobs } from "@/app/api/public/find-jobs/route";
import { getTrustedCompanies } from "@/modules/public/company-profile/services/company-profile.service";
import { getPublicUpcomingPlatformFairs } from "@/modules/public/career-fairs/public-career-fairs.service";
import {
  getLandingPagePayload,
  getLatestCareerArticles,
  getLiveJobCategories,
  getPublicPartnerSchools,
} from "@/modules/public/landing-content/server/landing-content.service";
import {
  DEFAULT_METRIC_CONFIGS,
  DEFAULT_PAGE_SECTIONS,
  DEFAULT_ROLE_SPOTLIGHT_PILLARS,
} from "@/modules/public/landing-content/defaults";
import {
  parseFeaturedJobsShowcaseConfig,
  parseHeroFloatingJobsConfig,
  parseTrustedEmployersConfig,
  resolveFeaturedJobs,
  type MetricDisplayConfig,
  type RoleSpotlightPillar,
} from "@/modules/public/landing-content/types";
import { getPrimaryPlatformCompanyServer } from "@/modules/public/landing-content/server/public-bootstrap.server";
import { resolveSiteUrl, serializeJsonLd, SITE_NAME } from "@/lib/seo";
import type { PopularPreset } from "@/modules/public/find-jobs/types";

export const dynamic = "force-dynamic";

const HOME_TITLE = "LinkBridge — Find Jobs, Verified Employers & Career Opportunities";
const HOME_DESCRIPTION =
  "Connect with verified employers, explore job openings across the Philippines, and build your verified career profile on LinkBridge.";

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: `${resolveSiteUrl()}/`,
    siteName: SITE_NAME,
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
};

const CATEGORY_STYLES = [
  { icon: Code2, color: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20" },
  { icon: PenTool, color: "bg-pink-500/10 text-pink-600 dark:text-pink-400 border-pink-500/20" },
  { icon: Megaphone, color: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20" },
  { icon: Database, color: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20" },
  { icon: TrendingUp, color: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20" },
  { icon: HeartPulse, color: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20" },
];

function pickCategoryStyle(name: string, idx: number) {
  const lower = name.toLowerCase();
  if (lower.includes("soft") || lower.includes("tech") || lower.includes("it") || lower.includes("dev") || lower.includes("eng")) {
    return CATEGORY_STYLES[0]!;
  }
  if (lower.includes("design") || lower.includes("creative") || lower.includes("ui")) {
    return CATEGORY_STYLES[1]!;
  }
  if (lower.includes("market") || lower.includes("sales") || lower.includes("media")) {
    return CATEGORY_STYLES[2]!;
  }
  if (lower.includes("data") || lower.includes("ai") || lower.includes("analytics")) {
    return CATEGORY_STYLES[3]!;
  }
  if (lower.includes("fin") || lower.includes("account") || lower.includes("business") || lower.includes("admin")) {
    return CATEGORY_STYLES[4]!;
  }
  if (lower.includes("health") || lower.includes("med") || lower.includes("care")) {
    return CATEGORY_STYLES[5]!;
  }
  return CATEGORY_STYLES[idx % CATEGORY_STYLES.length]!;
}

function getInitials(name?: string | null): string {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getRelativeTimeString(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 60) return `${Math.max(1, diffMins)}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
}

interface RawJob {
  job_id: number;
  company_id: number | null;
  job_title: string;
  job_type: string;
  work_arrangement: string;
  job_location: string;
  salary_type: string;
  salary_min: number | string | null;
  salary_max: number | string | null;
  salary_negotiable: boolean;
  currency: string | null;
  created_at: string;
}

interface RawCompany {
  company_id: number;
  company_name: string;
  company_logo: string | null;
  verification_status?: string | null;
}

interface RawSkillMap {
  job_id: number;
  skill_id: {
    skill_name: string;
  } | null;
}

function formatSalary(job: RawJob): string {
  if (job.salary_negotiable) return "Negotiable";
  const currency = job.currency ?? "PHP";
  if (job.salary_type === "Fixed Salary" && job.salary_min) {
    return `${currency} ${Number(job.salary_min).toLocaleString()} / mo`;
  }
  if (job.salary_min && job.salary_max) {
    return `${currency} ${Number(job.salary_min).toLocaleString()} – ${Number(job.salary_max).toLocaleString()} / mo`;
  }
  if (job.salary_min) return `${currency} ${Number(job.salary_min).toLocaleString()}+ / mo`;
  return "Competitive salary";
}

async function getFeaturedJobs(pinnedJobIds: number[] = []) {
  const DIRECTUS_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
  const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (DIRECTUS_TOKEN) headers["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;

  try {
    const fields = [
      "job_id",
      "company_id",
      "job_title",
      "job_type",
      "work_arrangement",
      "job_location",
      "salary_type",
      "salary_min",
      "salary_max",
      "salary_negotiable",
      "currency",
      "created_at",
    ].join(",");

    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_posting?filter[status][_eq]=ACTIVE&sort[]=-created_at&fields=${fields}&limit=50`,
      { headers, cache: "no-store" }
    );
    if (!res.ok) return [];
    const json = await res.json();
    const rawJobs: RawJob[] = [...(json.data ?? [])];

    // Fetch any explicitly pinned/curated active job IDs not already in the newest 50
    const loadedJobIds = new Set(rawJobs.map((j) => Number(j.job_id)));
    const missingPinnedIds = Array.from(
      new Set(pinnedJobIds.filter((id) => id > 0 && !loadedJobIds.has(id)))
    );
    if (missingPinnedIds.length > 0) {
      const extraRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_job_posting?filter[status][_eq]=ACTIVE&filter[job_id][_in]=${missingPinnedIds.join(",")}&fields=${fields}&limit=${Math.min(missingPinnedIds.length, 50)}`,
        { headers, cache: "no-store" }
      );
      if (extraRes.ok) {
        const extraJson = await extraRes.json();
        rawJobs.push(...(extraJson.data ?? []));
      }
    }

    if (rawJobs.length === 0) return [];

    const uniqueRawJobs = Array.from(
      new Map(rawJobs.map((j) => [j.job_id, j])).values()
    );
    const companyIds = Array.from(
      new Set(uniqueRawJobs.map((j) => j.company_id).filter((id): id is number => Boolean(id)))
    );

    // Strictly enforce verified, public, active employers only
    const companiesMap: Record<
      number,
      { name: string; logo: string | null; verified: boolean }
    > = {};
    if (companyIds.length > 0) {
      const compRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_company?filter[company_id][_in]=${companyIds.join(",")}&filter[verification_status][_eq]=VERIFIED&filter[is_public][_eq]=1&filter[is_active][_eq]=1&fields=company_id,company_name,company_logo,verification_status&limit=200`,
        { headers, cache: "no-store" }
      );
      if (compRes.ok) {
        const compJson = await compRes.json();
        (compJson.data ?? []).forEach((c: RawCompany) => {
          companiesMap[c.company_id] = {
            name: c.company_name,
            logo: c.company_logo ?? null,
            verified: c.verification_status === "VERIFIED",
          };
        });
      }
    }

    const verifiedJobs = uniqueRawJobs.filter(
      (j) => Boolean(j.company_id && companiesMap[j.company_id])
    );
    if (verifiedJobs.length === 0) return [];

    const jobIds = verifiedJobs.map((j) => j.job_id);
    const skillsMap: Record<number, string[]> = {};
    if (jobIds.length > 0) {
      const skillsRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_job_skills_map?filter[job_id][_in]=${jobIds.join(",")}&fields=job_id,skill_id.skill_name&limit=500`,
        { headers, cache: "no-store" }
      );
      if (skillsRes.ok) {
        const skillsJson = await skillsRes.json();
        (skillsJson.data ?? []).forEach((m: RawSkillMap) => {
          const jobId = m.job_id;
          if (!skillsMap[jobId]) skillsMap[jobId] = [];
          const skillName = m.skill_id?.skill_name?.trim();
          if (skillName && !skillsMap[jobId].includes(skillName)) {
            skillsMap[jobId].push(skillName);
          }
        });
      }
    }

    const nowMs = Date.now();
    return verifiedJobs.map((j) => {
      const company = companiesMap[j.company_id!]!;
      const createdMs = Date.parse(j.created_at);
      const isNew = !Number.isNaN(createdMs) && nowMs - createdMs >= 0 && nowMs - createdMs < 24 * 60 * 60 * 1000;
      return {
        id: j.job_id,
        title: j.job_title,
        company: company.name,
        verified: company.verified,
        location: j.job_location,
        workArrangement: j.work_arrangement || null,
        type: formatJobType(j.job_type),
        salary: formatSalary(j),
        logo:
          formatImageAssetUrl(company.logo, {
            width: 104,
            height: 104,
            fit: "cover",
            quality: 80,
          }) || getInitials(company.name),
        posted: getRelativeTimeString(j.created_at),
        createdAtMs: Number.isNaN(createdMs) ? 0 : createdMs,
        isNew,
        tags: (skillsMap[j.job_id] ?? []).slice(0, 3),
      };
    });
  } catch (err) {
    console.error("Error loading featured jobs:", err);
    return [];
  }
}

function renderHighlightedTitle(title: string, highlightWord?: string) {
  if (!highlightWord || !title.includes(highlightWord)) {
    return title;
  }
  const idx = title.lastIndexOf(highlightWord);
  const before = title.slice(0, idx);
  const after = title.slice(idx + highlightWord.length);
  return (
    <>
      {before}
      <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-[var(--season-via)] to-[var(--season-to)]">
        {highlightWord}
      </span>
      {after}
    </>
  );
}

export default async function Page() {
  const cmsPayload = await getLandingPagePayload("home");
  const heroFloatingConfig = parseHeroFloatingJobsConfig(
    cmsPayload.sections.hero?.content_json
  );
  const featuredJobsShowcaseConfig = parseFeaturedJobsShowcaseConfig(
    cmsPayload.sections.featured_jobs?.content_json
  );
  const homeVerifiedConfig = parseTrustedEmployersConfig(
    cmsPayload.sections.verified_network?.content_json,
    { maxCompanies: 6 }
  );

  const pinnedJobIds = [
    ...heroFloatingConfig.featuredJobIds,
    ...featuredJobsShowcaseConfig.featuredJobIds,
  ];

  const [
    allVerifiedJobs,
    publicJobsRes,
    rawLiveCategories,
    trustedCompanies,
    partnerSchools,
    latestArticles,
    upcomingPlatformFairs,
    primaryCompany,
  ] = await Promise.all([
    getFeaturedJobs(pinnedJobIds),
    getPublicJobs({ limit: 1 }).catch(() => null),
    getLiveJobCategories(6).catch(() => []),
    getTrustedCompanies(homeVerifiedConfig.maxCompanies, homeVerifiedConfig).catch(() => []),
    getPublicPartnerSchools(6).catch(() => []),
    getLatestCareerArticles(3).catch(() => []),
    getPublicUpcomingPlatformFairs(6).catch(() => []),
    getPrimaryPlatformCompanyServer().catch(() => null),
  ]);

  const siteUrl = resolveSiteUrl();
  const socialLinks = [
    primaryCompany?.company_linkedin,
    primaryCompany?.company_facebook,
    primaryCompany?.company_instagram,
    primaryCompany?.company_x,
    primaryCompany?.company_youtube,
  ].filter(
    (link): link is string =>
      typeof link === "string" && link.trim().startsWith("https://")
  );

  const websiteJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    alternateName: ["LinkBridge PH", "linkbridge.ph"],
    url: `${siteUrl}/`,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/find-jobs?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  const organizationJsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: `${siteUrl}/`,
    logo: `${siteUrl}/Link-Bridge-icon.png`,
    ...(socialLinks.length > 0 ? { sameAs: socialLinks } : {}),
  };

  const floatingJobs = heroFloatingConfig.showFloatingJobs
    ? resolveFeaturedJobs(allVerifiedJobs, {
        selectionMode: heroFloatingConfig.selectionMode,
        featuredJobIds: heroFloatingConfig.featuredJobIds,
        maxJobs: heroFloatingConfig.maxFloatingJobs,
      })
    : [];

  const jobs = resolveFeaturedJobs(allVerifiedJobs, featuredJobsShowcaseConfig);

  const popularPresets: PopularPreset[] = publicJobsRes?.meta?.popularPresets ?? [];
  const { sections, faqs, stats } = cmsPayload;

  // Deduplicate live categories by lowercase name
  const liveCategories = Array.from(
    new Map(rawLiveCategories.map((c) => [c.name.trim().toLowerCase(), c])).values()
  );

  const heroSection = sections.hero ?? DEFAULT_PAGE_SECTIONS.home.hero;
  const metricsSection = sections.trust_metrics ?? DEFAULT_PAGE_SECTIONS.home.trust_metrics;
  const spotlightSection =
    sections.ecosystem_spotlight ?? DEFAULT_PAGE_SECTIONS.home.ecosystem_spotlight;
  const categoriesSection = sections.categories ?? DEFAULT_PAGE_SECTIONS.home.categories;
  const featuredJobsSection = sections.featured_jobs ?? DEFAULT_PAGE_SECTIONS.home.featured_jobs;
  const verifiedNetworkSection =
    sections.verified_network ?? DEFAULT_PAGE_SECTIONS.home.verified_network;
  const careerAdviceSection = sections.career_advice ?? DEFAULT_PAGE_SECTIONS.home.career_advice;
  const faqSection = sections.faq ?? DEFAULT_PAGE_SECTIONS.home.faq;
  const ctaSection = sections.cta ?? DEFAULT_PAGE_SECTIONS.home.cta;

  const heroTitle = heroSection.title ?? "";
  const heroHighlight =
    typeof heroSection.content_json?.highlightWord === "string"
      ? heroSection.content_json.highlightWord
      : undefined;

  const spotlightPillars = Array.isArray(spotlightSection.content_json?.pillars)
    ? (spotlightSection.content_json.pillars as RoleSpotlightPillar[])
    : DEFAULT_ROLE_SPOTLIGHT_PILLARS;

  const metricConfigs = Array.isArray(metricsSection.content_json?.metrics)
    ? (metricsSection.content_json.metrics as MetricDisplayConfig[])
    : DEFAULT_METRIC_CONFIGS;

  const hideZeroCounts =
    typeof metricsSection.content_json?.hideZeroCounts === "boolean"
      ? metricsSection.content_json.hideZeroCounts
      : true;

  const verifiedNetworkConfig = {
    ...(DEFAULT_PAGE_SECTIONS.home.verified_network.content_json as unknown as VerifiedNetworkConfig),
    ...(verifiedNetworkSection.content_json as Partial<VerifiedNetworkConfig>),
  };

  const featuredJobsConfig = {
    ...(DEFAULT_PAGE_SECTIONS.home.featured_jobs.content_json as Record<string, string>),
    ...(featuredJobsSection.content_json as Record<string, string>),
  };

  const careerAdviceConfig = {
    ...(DEFAULT_PAGE_SECTIONS.home.career_advice.content_json as unknown as LatestCareerAdviceConfig),
    ...(careerAdviceSection.content_json as Partial<LatestCareerAdviceConfig>),
  };

  const ctaConfig = {
    ...(DEFAULT_PAGE_SECTIONS.home.cta.content_json as unknown as LandingCTAConfig),
    ...(ctaSection.content_json as Partial<LandingCTAConfig>),
  };

  const faqMaxItems =
    typeof faqSection.content_json?.maxItems === "number"
      ? faqSection.content_json.maxItems
      : 4;
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <div className="relative isolate min-h-screen text-foreground font-sans selection:bg-muted">
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(websiteJsonLd) }}
      />
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd) }}
      />
      <ScrollProgressBeam />
      <div className="relative z-10">
        {/* HERO SECTION WITH MULTI-LAYER PARALLAX */}
        {heroSection.is_visible && (
          <ParallaxHeroStage>
          <section className="relative pt-4 pb-10 md:pt-16 md:pb-14">
            <HeroBackdrop />
            {heroFloatingConfig.showFloatingJobs && (
              <HeroFloatingJobs
                jobs={floatingJobs}
                maxCards={heroFloatingConfig.maxFloatingJobs}
                showPostedDate={heroFloatingConfig.showPostedDate}
                showCompany={heroFloatingConfig.showCompany}
                showSalary={heroFloatingConfig.showSalary}
              />
            )}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
              <StaggerContainer immediate>
                {heroSection.badge_text && (
                  <StaggerChild>
                    <Badge
                      variant="secondary"
                      className="mb-5 py-1.5 px-4 rounded-full shadow-sm bg-white/80 dark:bg-card/70 backdrop-blur-md text-xs sm:text-sm border border-primary/25 text-primary font-semibold"
                    >
                      <Layers className="w-3.5 h-3.5 mr-1.5" />
                      {heroSection.badge_text}
                    </Badge>
                  </StaggerChild>
                )}

                <StaggerChild>
                  <h1 className="text-3xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold tracking-tight text-foreground mb-5 max-w-4xl mx-auto leading-[1.08] wrap-anywhere">
                    {renderHighlightedTitle(heroTitle, heroHighlight)}
                  </h1>
                </StaggerChild>

                {heroSection.subtitle && (
                  <StaggerChild>
                    <p className="text-sm sm:text-base md:text-lg text-muted-foreground mb-8 max-w-2xl mx-auto leading-relaxed wrap-anywhere">
                      {heroSection.subtitle}
                    </p>
                  </StaggerChild>
                )}

                <StaggerChild>
                  <HomeSearchBar />
                </StaggerChild>

                {popularPresets.length > 0 && (
                  <StaggerChild>
                    <div className="mt-5 text-xs sm:text-sm text-muted-foreground flex items-center justify-center gap-2 flex-wrap">
                      <span className="font-medium text-foreground/80">Popular searches:</span>
                      {popularPresets.map((preset) => {
                        const href =
                          preset.type === "work_setup"
                            ? `/find-jobs?work_setup=${encodeURIComponent(preset.label)}`
                            : preset.type === "job_type"
                            ? `/find-jobs?job_type=${encodeURIComponent(preset.label)}`
                            : `/find-jobs?q=${encodeURIComponent(preset.label)}`;

                        return (
                          <Link
                            key={`${preset.type}-${preset.label}`}
                            href={href}
                            className="px-2.5 py-0.5 rounded-full border border-border/70 bg-white/60 dark:bg-card/50 hover:border-primary/40 hover:text-foreground transition-colors"
                          >
                            {preset.label}
                          </Link>
                        );
                      })}
                    </div>
                  </StaggerChild>
                )}
              </StaggerContainer>
            </div>
          </section>
          </ParallaxHeroStage>
        )}

        {/* LIVE ECOSYSTEM METRICS STRIP */}
        {metricsSection.is_visible && (
          <EcosystemStatsStrip
            stats={stats}
            configs={metricConfigs}
            hideZeroCounts={hideZeroCounts}
          />
        )}

        {/* INTERACTIVE 3-ROLE ECOSYSTEM SPOTLIGHT (Dynamic login default tab + smooth motion) */}
        {spotlightSection.is_visible && (
          <EcosystemSpotlight
            badgeText={spotlightSection.badge_text}
            title={spotlightSection.title}
            subtitle={spotlightSection.subtitle}
            pillars={spotlightPillars}
          />
        )}

        {/* LIVE CATEGORIES + FEATURED JOBS */}
        <div className="flex flex-col">
          {/* FEATURED OPPORTUNITIES */}
          {featuredJobsSection.is_visible && (
            <section className="py-14 md:py-20 md:order-2">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8 md:mb-12">
                  <div className="max-w-2xl wrap-anywhere">
                    {featuredJobsSection.badge_text && (
                      <Badge
                        variant="secondary"
                        className="mb-3 py-1 px-3 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold"
                      >
                        {featuredJobsSection.badge_text}
                      </Badge>
                    )}
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                      {featuredJobsSection.title}
                    </h2>
                    {featuredJobsSection.subtitle && (
                      <p className="text-sm sm:text-base text-muted-foreground mt-2">
                        {featuredJobsSection.subtitle}
                      </p>
                    )}
                  </div>
                  <Button asChild variant="ghost" className="w-fit group cursor-pointer">
                    <Link href={featuredJobsConfig.ctaHref || "/find-jobs"}>
                      {featuredJobsConfig.ctaLabel}
                      <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </Button>
                </div>

                {jobs.length > 0 ? (
                  <StaggerContainer className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {jobs.map((job, idx) => (
                      <StaggerChild key={job.id}>
                        <ParallaxDepth offset={idx % 2 === 0 ? 14 : -14} className="h-full">
                          <GlassSpotlightCard className="rounded-2xl h-full">
                            <div className="bg-white/95 dark:bg-card/90 border border-border/80 p-5 sm:p-6 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.05)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_30px_var(--season-glow)] hover:border-primary/40 transition-all duration-300 grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-4 items-start content-start h-full wrap-anywhere">
                            <div className="w-13 h-13 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-xl flex items-center justify-center text-base font-bold shrink-0 overflow-hidden col-start-1 row-start-1 sm:row-end-5">
                              {typeof job.logo === "string" &&
                              (job.logo.startsWith("http") || job.logo.startsWith("/")) ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={job.logo}
                                  alt=""
                                  width={52}
                                  height={52}
                                  loading="lazy"
                                  decoding="async"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                job.logo
                              )}
                            </div>

                            <div className="col-start-2 row-start-1 flex justify-between items-start gap-2">
                              <h3 className="min-w-0 text-base sm:text-lg font-bold text-foreground hover:text-primary transition-colors leading-snug">
                                <Link href={`/find-jobs?open_job=${job.id}`}>{job.title}</Link>
                              </h3>
                              <div className="flex shrink-0 items-center gap-1.5">
                                {job.isNew && (
                                  <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-[10px] sm:text-xs">
                                    New
                                  </Badge>
                                )}
                                <Badge
                                  variant="outline"
                                  className="bg-muted/80 text-[10px] sm:text-xs"
                                >
                                  {job.type}
                                </Badge>
                              </div>
                            </div>

                            <div className="col-start-1 col-end-3 row-start-2 sm:col-start-2 sm:col-end-3 min-w-0 mt-1.5 mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground text-xs sm:text-sm">
                              <span className="font-medium text-foreground inline-flex items-center gap-1">
                                {job.company}
                                {job.verified && (
                                  <ShieldCheck
                                    className="w-3.5 h-3.5 text-emerald-500 shrink-0"
                                    aria-label="Verified Employer"
                                  />
                                )}
                              </span>
                              <span>•</span>
                              <span className="flex items-center min-w-0 max-w-full">
                                <MapPin className="w-3 h-3 mr-1 shrink-0" />
                                <span className="truncate" title={job.location}>
                                  {job.location}
                                </span>
                              </span>
                              {job.workArrangement && (
                                <>
                                  <span>•</span>
                                  <span className="inline-flex items-center gap-1 text-primary/90 font-medium">
                                    <Laptop className="w-3 h-3 shrink-0" />
                                    {job.workArrangement}
                                  </span>
                                </>
                              )}
                            </div>

                            {featuredJobsShowcaseConfig.showSkills && job.tags.length > 0 && (
                              <div className="col-start-1 col-end-3 row-start-3 sm:col-start-2 sm:col-end-3 min-w-0 mt-2 flex flex-wrap gap-1.5 mb-4">
                                {job.tags.map((tag) => (
                                  <Badge
                                    key={tag}
                                    variant="secondary"
                                    className="font-medium text-[11px] max-w-full"
                                  >
                                    {tag}
                                  </Badge>
                                ))}
                              </div>
                            )}

                            <div className="col-start-1 col-end-3 row-start-4 sm:col-start-2 sm:col-end-3 min-w-0 flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:flex-nowrap sm:justify-between mt-auto pt-3 border-t border-border/70">
                              {featuredJobsShowcaseConfig.showSalary && (
                                <div className="text-sm font-semibold text-foreground">
                                  {job.salary}
                                </div>
                              )}
                              {featuredJobsShowcaseConfig.showPostedDate && (
                                <span className="text-xs text-muted-foreground sm:ml-auto">
                                  {job.posted}
                                </span>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                className={`text-xs rounded-full shadow-2xs cursor-pointer w-full sm:w-auto ${
                                  !featuredJobsShowcaseConfig.showPostedDate ? "sm:ml-auto" : ""
                                }`}
                                asChild
                              >
                                <Link
                                  href={`/find-jobs?open_job=${job.id}`}
                                  aria-label={`View details for ${job.title} at ${job.company}`}
                                >
                                  View Details
                                </Link>
                              </Button>
                            </div>
                          </div>
                          </GlassSpotlightCard>
                        </ParallaxDepth>
                      </StaggerChild>
                    ))}
                  </StaggerContainer>
                ) : (
                  <div className="text-center py-12 px-6 rounded-2xl border border-border/80 bg-white/95 dark:bg-card/90 max-w-xl mx-auto shadow-sm">
                    <div className="w-12 h-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4">
                      <Briefcase className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">
                      {featuredJobsConfig.emptyTitle}
                    </h3>
                    <p className="text-sm text-muted-foreground mb-6">
                      {featuredJobsConfig.emptyDesc}
                    </p>
                    <Button className="rounded-full px-6 cursor-pointer" asChild>
                      <Link href={featuredJobsConfig.emptyCtaHref || "/find-jobs"}>
                        {featuredJobsConfig.emptyCtaLabel}
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* UPCOMING PUBLIC PLATFORM CAREER FAIRS */}
          <UpcomingPlatformFairsSection events={upcomingPlatformFairs} />

          {/* LIVE ACTIVE JOB CATEGORIES (vs_role_category + vs_job_posting) */}
          {categoriesSection.is_visible && liveCategories.length > 0 && (
            <section className="py-12 md:py-16 md:order-1">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="mb-6 md:mb-10 max-w-2xl wrap-anywhere">
                  {categoriesSection.badge_text && (
                    <Badge
                      variant="secondary"
                      className="mb-3 py-1 px-3 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold"
                    >
                      {categoriesSection.badge_text}
                    </Badge>
                  )}
                  <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
                    {categoriesSection.title}
                  </h2>
                  {categoriesSection.subtitle && (
                    <p className="text-sm sm:text-base text-muted-foreground mt-2">
                      {categoriesSection.subtitle}
                    </p>
                  )}
                </div>

                <StaggerContainer className="grid grid-cols-2 gap-3 md:gap-5 lg:grid-cols-3">
                  {liveCategories.map((cat, idx) => {
                    const style = pickCategoryStyle(cat.name, idx);
                    const IconComp = style.icon;
                    const colOffset = idx % 3 === 1 ? -12 : 12;
                    const isLead = idx === 0 && liveCategories.length >= 6;
                    return (
                      <StaggerChild key={cat.id} className={cn(isLead && "lg:col-span-2 lg:row-span-2")}>
                        <ParallaxDepth offset={colOffset} className="h-full">
                          <GlassSpotlightCard className="rounded-xl md:rounded-2xl h-full">
                            <Link
                              href={`/find-jobs?q=${encodeURIComponent(cat.name)}`}
                              className="block h-full"
                            >
                              <div className="group flex flex-col border border-border/80 rounded-xl md:rounded-2xl p-4 md:p-5 hover:border-primary/40 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.3)] hover:shadow-[0_8px_30px_var(--season-glow)] transition-all duration-300 cursor-pointer bg-white/95 dark:bg-card/90 h-full wrap-anywhere">
                                <div className="flex items-start justify-between gap-2 mb-3">
                                  <div
                                    className={`w-10 h-10 md:w-11 md:h-11 rounded-xl border flex items-center justify-center shrink-0 ${style.color}`}
                                  >
                                    <IconComp className="w-5 h-5" />
                                  </div>
                                  {cat.openRoles > 0 && (
                                    <Badge
                                      variant="secondary"
                                      className="text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                    >
                                      {cat.openRoles} {cat.openRoles === 1 ? "open role" : "open roles"}
                                    </Badge>
                                  )}
                                </div>
                                <h3
                                  className={cn(
                                    "text-sm sm:text-base font-bold text-foreground group-hover:text-primary transition-colors",
                                    isLead && "lg:text-2xl"
                                  )}
                                >
                                  {cat.name}
                                </h3>
                                {cat.description && (
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2 hidden sm:block">
                                    {cat.description}
                                  </p>
                                )}
                                <p className="text-muted-foreground mt-auto pt-2 flex items-center text-xs font-medium group-hover:text-primary transition-colors">
                                  {cat.openRoles > 0 ? "Browse roles" : "Explore field"}
                                  <ChevronRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-0.5 transition-transform" />
                                </p>
                              </div>
                            </Link>
                          </GlassSpotlightCard>
                        </ParallaxDepth>
                      </StaggerChild>
                    );
                  })}
                </StaggerContainer>
              </div>
            </section>
          )}
        </div>

        {/* VERIFIED EMPLOYERS & PARTNER SCHOOLS SHOWCASE */}
        {verifiedNetworkSection.is_visible && (
          <VerifiedNetworkShowcase
            badgeText={verifiedNetworkSection.badge_text}
            title={verifiedNetworkSection.title}
            subtitle={verifiedNetworkSection.subtitle}
            companies={trustedCompanies}
            schools={partnerSchools}
            config={verifiedNetworkConfig}
          />
        )}

        {/* LATEST CAREER ADVICE PREVIEW */}
        {careerAdviceSection.is_visible && latestArticles.length > 0 && (
          <LatestCareerAdviceSection
            badgeText={careerAdviceSection.badge_text}
            title={careerAdviceSection.title}
            subtitle={careerAdviceSection.subtitle}
            articles={latestArticles}
            config={careerAdviceConfig}
          />
        )}

        {/* HOMEPAGE QUICK FAQ (DB-BACKED) */}
        {faqSection.is_visible && faqs.length > 0 && (
          <PublicFaqAccordion
            badgeText={faqSection.badge_text}
            title={faqSection.title}
            subtitle={faqSection.subtitle}
            faqs={faqs}
            maxItems={faqMaxItems}
            showRoleFilter
          />
        )}

        {/* DYNAMIC 3-ROLE CTA SECTION */}
        {ctaSection.is_visible && (
          <LandingCTA
            badgeText={ctaSection.badge_text}
            title={ctaSection.title}
            subtitle={ctaSection.subtitle}
            config={ctaConfig}
          />
        )}
      </div>
    </div>
  );
}
