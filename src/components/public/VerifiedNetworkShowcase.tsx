// src/components/public/VerifiedNetworkShowcase.tsx
"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Building2,
  GraduationCap,
  ShieldCheck,
  MapPin,
  Briefcase,
  ArrowRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SlideUp } from "@/components/shared/MotionContainer";
import {
  GlassSpotlightCard,
  ParallaxScaleReveal,
} from "@/components/public/ParallaxMotion";
import { useAuthSession } from "@/hooks/useAuthSession";
import { formatImageAssetUrl } from "@/lib/utils";
import type { TrustedCompany } from "@/modules/public/company-profile/types";
import type { PublicPartnerSchool } from "@/modules/public/landing-content/types";

export interface VerifiedNetworkConfig {
  employersTabLabel: string;
  schoolsTabLabel: string;
  employersCtaLabel: string;
  employersCtaHref: string;
  schoolsCtaLabel: string;
  schoolsCtaHref: string;
  emptyEmployersTitle: string;
  emptyEmployersDesc: string;
  emptyEmployersCtaLabel: string;
  emptyEmployersCtaHref: string;
  emptySchoolsTitle: string;
  emptySchoolsDesc: string;
  emptySchoolsCtaLabel: string;
  emptySchoolsCtaHref: string;
}

interface VerifiedNetworkShowcaseProps {
  badgeText?: string | null;
  title?: string | null;
  subtitle?: string | null;
  companies: TrustedCompany[];
  schools: PublicPartnerSchool[];
  config: VerifiedNetworkConfig;
}

const TAB_SPRING = { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 };

const PANEL_VARIANTS = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 18 : -18,
  }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -18 : 18,
    transition: { duration: 0.18, ease: [0.4, 0, 1, 1] as const },
  }),
};

function getInitials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "LB"
  );
}

function OrgAvatar({
  src,
  name,
  tone,
}: {
  src?: string | null;
  name: string;
  tone: "employer" | "school";
}) {
  const [failed, setFailed] = useState(false);
  const optimizedSrc = formatImageAssetUrl(src, {
    width: 96,
    height: 96,
    fit: "cover",
    quality: 80,
  });

  if (!optimizedSrc || failed) {
    return (
      <div
        className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 border ${
          tone === "school"
            ? "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20"
            : "bg-primary/10 text-primary border-primary/20"
        }`}
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <div className="w-12 h-12 rounded-xl overflow-hidden border border-border/80 bg-muted/40 shrink-0 flex items-center justify-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={optimizedSrc}
        alt=""
        width={48}
        height={48}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover"
      />
    </div>
  );
}

export function VerifiedNetworkShowcase({
  badgeText,
  title,
  subtitle,
  companies,
  schools,
  config,
}: VerifiedNetworkShowcaseProps) {
  const session = useAuthSession();

  // Preserve server-resolved CMS ordering (auto, pinned_first, curated) and maxCompanies cap
  const featuredCompanies = useMemo(() => {
    const seen = new Set<number>();
    return companies.filter((c) => {
      if (seen.has(c.companyId)) return false;
      seen.add(c.companyId);
      return true;
    });
  }, [companies]);

  const featuredSchools = useMemo(() => {
    const seen = new Set<number>();
    return schools
      .filter((s) => {
        if (seen.has(s.schoolId)) return false;
        seen.add(s.schoolId);
        return true;
      })
      .slice(0, 6);
  }, [schools]);

  const companyGridCols =
    featuredCompanies.length === 1
      ? "grid-cols-1 max-w-md mx-auto"
      : featuredCompanies.length === 2
      ? "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  const schoolGridCols =
    featuredSchools.length === 1
      ? "grid-cols-1 max-w-md mx-auto"
      : featuredSchools.length === 2
      ? "grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto"
      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3";

  const hasCompanies = featuredCompanies.length > 0;
  const hasSchools = featuredSchools.length > 0;

  const defaultTab: "companies" | "schools" =
    session.isSchool || (!hasCompanies && hasSchools) ? "schools" : "companies";

  const [manualTab, setManualTab] = useState<{
    tab: "companies" | "schools";
    direction: number;
  } | null>(null);

  const tab = manualTab?.tab ?? defaultTab;
  const direction = manualTab?.direction ?? 1;

  const handleTabChange = (next: "companies" | "schools") => {
    if (next === tab) return;
    setManualTab({ tab: next, direction: next === "schools" ? 1 : -1 });
  };

  return (
    <section className="py-14 md:py-20" aria-labelledby="verified-network-heading">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <SlideUp className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8 md:mb-10">
          <div className="max-w-2xl wrap-anywhere">
            {badgeText && (
              <Badge
                variant="secondary"
                className="mb-3 py-1 px-3 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 text-xs font-semibold"
              >
                <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
                {badgeText}
              </Badge>
            )}
            {title && (
              <h2
                id="verified-network-heading"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
              >
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-sm sm:text-base text-muted-foreground mt-2">{subtitle}</p>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Verified network organizations"
            className="inline-flex p-1 rounded-full bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 w-fit"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === "companies"}
              onClick={() => handleTabChange("companies")}
              className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors duration-200 cursor-pointer ${
                tab === "companies"
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab === "companies" && (
                <motion.span
                  layoutId="verified-network-tab-pill"
                  transition={TAB_SPRING}
                  className="absolute inset-0 rounded-full bg-primary shadow-xs"
                />
              )}
              <Building2 className="w-4 h-4 relative z-10" />
              <span className="relative z-10">{config.employersTabLabel}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "schools"}
              onClick={() => handleTabChange("schools")}
              className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors duration-200 cursor-pointer ${
                tab === "schools"
                  ? "text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab === "schools" && (
                <motion.span
                  layoutId="verified-network-tab-pill"
                  transition={TAB_SPRING}
                  className="absolute inset-0 rounded-full bg-purple-600 shadow-xs"
                />
              )}
              <GraduationCap className="w-4 h-4 relative z-10" />
              <span className="relative z-10">{config.schoolsTabLabel}</span>
            </button>
          </div>
        </SlideUp>

        <ParallaxScaleReveal>
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          {tab === "companies" ? (
            <motion.div
              key="companies"
              custom={direction}
              variants={PANEL_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {hasCompanies ? (
                <>
                  <div className={`grid gap-4 sm:gap-5 ${companyGridCols}`}>
                    {featuredCompanies.map((comp, idx) => (
                      <motion.div
                        key={comp.companyId}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.26, delay: idx * 0.04 }}
                      >
                        <GlassSpotlightCard className="rounded-2xl h-full">
                        <Link
                          href={`/companies/${encodeURIComponent(comp.companyCode)}`}
                          className="group bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] hover:border-primary/40 hover:shadow-[0_10px_30px_rgba(37,99,235,0.12)] transition-all duration-300 flex items-start gap-4 h-full wrap-anywhere"
                        >
                          <OrgAvatar
                            src={comp.companyLogo}
                            name={comp.companyName}
                            tone="employer"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <h3 className="text-sm sm:text-base font-bold text-foreground group-hover:text-primary transition-colors truncate">
                                {comp.companyName}
                              </h3>
                              {comp.verified && (
                                <ShieldCheck
                                  className="w-4 h-4 text-emerald-500 shrink-0"
                                  aria-label="Verified employer"
                                />
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                              {comp.industryName || config.employersTabLabel}
                            </p>
                            <div className="mt-3 flex items-center justify-between gap-2">
                              <Badge
                                variant="secondary"
                                className="text-[11px] font-medium bg-muted/80"
                              >
                                <Briefcase className="w-3 h-3 mr-1" />
                                {comp.activeJobs > 0
                                  ? `${comp.activeJobs} active ${comp.activeJobs === 1 ? "role" : "roles"}`
                                  : "Verified Profile"}
                              </Badge>
                              <span className="text-xs font-medium text-primary inline-flex items-center opacity-80 group-hover:opacity-100">
                                View <ArrowRight className="w-3.5 h-3.5 ml-1" />
                              </span>
                            </div>
                          </div>
                        </Link>
                        </GlassSpotlightCard>
                      </motion.div>
                    ))}
                  </div>
                  <div className="mt-8 text-center">
                    <Button asChild variant="outline" className="rounded-full px-6 cursor-pointer">
                      <Link href={config.employersCtaHref}>
                        {config.employersCtaLabel}
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Link>
                    </Button>
                  </div>
                </>
              ) : (
                <div className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl p-8 text-center max-w-2xl mx-auto wrap-anywhere">
                  <Building2 className="w-8 h-8 text-primary mx-auto mb-3" />
                  <h3 className="text-base font-bold text-foreground">
                    {config.emptyEmployersTitle}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 mb-5">
                    {config.emptyEmployersDesc}
                  </p>
                  <Button asChild className="rounded-full px-6">
                    <Link href={config.emptyEmployersCtaHref}>
                      {config.emptyEmployersCtaLabel}
                    </Link>
                  </Button>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="schools"
              custom={direction}
              variants={PANEL_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {hasSchools ? (
                <>
                  <div className={`grid gap-4 sm:gap-5 ${schoolGridCols}`}>
                    {featuredSchools.map((school, idx) => (
                      <motion.div
                        key={school.schoolId}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.26, delay: idx * 0.04 }}
                      >
                        <GlassSpotlightCard className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 hover:border-purple-500/40 rounded-2xl p-5 shadow-[0_4px_20px_rgba(0,0,0,0.04)] dark:shadow-[0_4px_20px_rgba(0,0,0,0.28)] transition-colors flex items-start gap-4 h-full wrap-anywhere">
                        <OrgAvatar
                          src={school.schoolLogoUrl}
                          name={school.schoolName}
                          tone="school"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm sm:text-base font-bold text-foreground truncate">
                              {school.schoolName}
                            </h3>
                            <ShieldCheck
                              className="w-4 h-4 text-purple-500 shrink-0"
                              aria-label="Verified partner school"
                            />
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span className="truncate">{school.location}</span>
                          </p>
                          <div className="mt-3">
                            <Badge
                              variant="secondary"
                              className="text-[11px] font-medium bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20"
                            >
                              {school.schoolType}
                            </Badge>
                          </div>
                        </div>
                        </GlassSpotlightCard>
                      </motion.div>
                    ))}
                  </div>
                  {!session.authenticated && (
                    <div className="mt-8 text-center">
                      <Button asChild variant="outline" className="rounded-full px-6 cursor-pointer">
                        <Link href={config.schoolsCtaHref}>
                          {config.schoolsCtaLabel}
                          <ArrowRight className="w-4 h-4 ml-2" />
                        </Link>
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl p-8 text-center max-w-2xl mx-auto wrap-anywhere">
                  <GraduationCap className="w-8 h-8 text-purple-500 mx-auto mb-3" />
                  <h3 className="text-base font-bold text-foreground">
                    {config.emptySchoolsTitle}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-1 mb-5">
                    {config.emptySchoolsDesc}
                  </p>
                  {!session.authenticated && (
                    <Button asChild className="rounded-full px-6">
                      <Link href={config.emptySchoolsCtaHref}>
                        {config.emptySchoolsCtaLabel}
                      </Link>
                    </Button>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        </ParallaxScaleReveal>
      </div>
    </section>
  );
}
