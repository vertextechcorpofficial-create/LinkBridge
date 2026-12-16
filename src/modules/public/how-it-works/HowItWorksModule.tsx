// src/modules/public/how-it-works/HowItWorksModule.tsx
"use client";

import { useState, useMemo } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isRoleKey, type RoleGuide, type RoleKey } from "./types";
import { ROLE_GUIDES, SECTION_IDS } from "./config";
import {
  HeroSection,
  QuickOverview,
  StickyRoleTabs,
  RoadmapSection,
  FinalCTA,
  FAQSection,
  RoleSwitcherCards,
  NeedHelpSection,
  RoleNavigationProvider,
  type AuthenticatedCtaOverride,
} from "./components";
import type { EcosystemFlowNode } from "./components/HeroSection";
import type {
  PublicFaqRecord,
  PublicPageSectionRecord,
  PublicRoleGuideStepRecord,
  RoleGuideKey,
} from "@/modules/public/landing-content/types";

const ROLE_GUIDE_PATHS = ["/client", "/freelancer", "/school-admin"];
const PUBLIC_PATHS = ["/how-it-works", "/how-it-works/"];

interface Props {
  defaultRole?: RoleKey;
  singleRoleMode?: boolean;
  authenticatedCta?: AuthenticatedCtaOverride;
  heroSection?: PublicPageSectionRecord | null;
  roleMetaSection?: PublicPageSectionRecord | null;
  dbFaqs?: PublicFaqRecord[];
  dbRoleSteps?: Record<RoleGuideKey, PublicRoleGuideStepRecord[]>;
}

export default function HowItWorksModule({
  defaultRole = "employee",
  singleRoleMode = false,
  authenticatedCta,
  heroSection = null,
  roleMetaSection = null,
  dbFaqs,
  dbRoleSteps,
}: Props) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const isPublicPage = PUBLIC_PATHS.includes(pathname ?? "");
  const showBackButton =
    singleRoleMode || (!isPublicPage && ROLE_GUIDE_PATHS.some((p) => pathname?.includes(p)));

  const rawRole = searchParams.get("role")?.toLowerCase();
  const queryRole: RoleKey = singleRoleMode ? defaultRole : isRoleKey(rawRole) ? rawRole : defaultRole;

  const [optimisticRole, setOptimisticRole] = useState<RoleKey | null>(null);
  const [lastQueryRole, setLastQueryRole] = useState(queryRole);
  if (queryRole !== lastQueryRole) {
    setLastQueryRole(queryRole);
    setOptimisticRole(null);
  }

  const activeRole = optimisticRole ?? queryRole;

  const guide: RoleGuide = useMemo(() => {
    const base = ROLE_GUIDES[activeRole];
    const metaOverride = roleMetaSection?.content_json?.[activeRole] as
      | Partial<{
          heading: string;
          introduction: string;
          totalOnboardingTime: string;
          summary: string;
          finalCtaTitle: string;
          finalCtaSubtitle: string;
        }>
      | undefined;

    const mergedBase: RoleGuide = {
      ...base,
      heading: metaOverride?.heading || base.heading,
      introduction: metaOverride?.introduction || base.introduction,
      totalOnboardingTime: metaOverride?.totalOnboardingTime || base.totalOnboardingTime,
      summary: metaOverride?.summary || base.summary,
      finalCta: {
        ...base.finalCta,
        title: metaOverride?.finalCtaTitle || base.finalCta.title,
        subtitle: metaOverride?.finalCtaSubtitle || base.finalCta.subtitle,
      },
    };

    const overrideSteps = dbRoleSteps?.[activeRole];
    if (!overrideSteps || overrideSteps.length === 0) return mergedBase;

    return {
      ...mergedBase,
      steps: overrideSteps.map((step, idx) => {
        const fallbackStep = mergedBase.steps[idx];
        return {
          title: step.title,
          statusChip: step.status_chip || fallbackStep?.statusChip || `Step ${step.step_number}`,
          estimatedTime: step.estimated_time || fallbackStep?.estimatedTime || "Quick step",
          description: step.description,
          outcome: step.outcome || fallbackStep?.outcome || "",
          requirements:
            step.requirements.length > 0 ? step.requirements : fallbackStep?.requirements ?? [],
          action:
            step.cta_label && step.cta_route
              ? {
                  kind: step.cta_route.includes("signup") || step.cta_route.includes("register")
                    ? "register"
                    : "link",
                  label: step.cta_label,
                  route: step.cta_route,
                }
              : fallbackStep?.action,
          illustration: step.illustration_slug || fallbackStep?.illustration || "register",
          illustrationAlt: step.illustration_alt || fallbackStep?.illustrationAlt || step.title,
        };
      }),
    };
  }, [activeRole, dbRoleSteps, roleMetaSection]);

  const handleRoleChange = (role: RoleKey) => {
    if (singleRoleMode) return;
    setOptimisticRole(role);
    const params = new URLSearchParams(searchParams.toString());
    params.set("role", role);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const handleSwitchFromBottom = (role: RoleKey) => {
    handleRoleChange(role);
    document.getElementById(SECTION_IDS.overview)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const ecosystemFlow = Array.isArray(heroSection?.content_json?.ecosystemFlow)
    ? (heroSection.content_json.ecosystemFlow as EcosystemFlowNode[])
    : undefined;

  return (
    <RoleNavigationProvider authenticatedCta={authenticatedCta}>
      <div className="min-h-screen text-foreground relative">
        {showBackButton && (
          <div className="absolute top-4 left-4 sm:top-6 sm:left-8 z-30">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.back()}
              className="gap-2 text-xs font-semibold cursor-pointer bg-background/90 backdrop-blur-xs"
            >
              <ArrowLeft className="h-4 w-4" />
              Go back
            </Button>
          </div>
        )}

        {heroSection?.is_visible !== false && (
          <HeroSection
            badgeText={heroSection?.badge_text}
            title={heroSection?.title}
            subtitle={heroSection?.subtitle}
            ecosystemFlow={ecosystemFlow}
          />
        )}

        {!singleRoleMode && (
          <>
            <QuickOverview activeRole={activeRole} onSelectRole={handleRoleChange} />
            <StickyRoleTabs activeRole={activeRole} onSelectRole={handleRoleChange} />
          </>
        )}

        <RoadmapSection guide={guide} />

        {!singleRoleMode && <FinalCTA guide={guide} />}

        <FAQSection activeRole={activeRole} dbFaqs={dbFaqs} />

        {!singleRoleMode && <RoleSwitcherCards activeRole={activeRole} onSelectRole={handleSwitchFromBottom} />}

        <NeedHelpSection />
      </div>
    </RoleNavigationProvider>
  );
}
