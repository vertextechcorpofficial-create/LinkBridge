// src/app/(public)/companies/page.tsx
import { Metadata } from "next";
import { Suspense } from "react";
import {
  getBrowseCompanies,
  getIndustries,
  getCompanySizes,
  getTrustedCompanies,
} from "@/modules/public/company-profile/services/company-profile.service";
import { CompaniesBrowseModule } from "@/modules/public/company-profile";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";
import { parseTrustedEmployersConfig } from "@/modules/public/landing-content/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Browse Verified Companies | LinkBridge",
  description:
    "Find compliance-verified employers hiring qualified professionals on LinkBridge. Explore industries, company sizes, and job vacancies.",
  alternates: {
    canonical: "/companies",
  },
};

export default async function CompaniesPage() {
  const cmsPayload = await getLandingPagePayload("companies").catch(() => null);
  const trustedEmployersSection = cmsPayload?.sections?.trusted_employers ?? null;
  const trustedEmployersConfig = parseTrustedEmployersConfig(
    trustedEmployersSection?.content_json
  );
  const shouldLoadTrusted = trustedEmployersSection?.is_visible !== false;

  const [browseResult, industries, sizes, trustedCompanies] = await Promise.all([
    getBrowseCompanies({ sort: "most_jobs" }, { page: 1, limit: 10 }),
    getIndustries(),
    getCompanySizes(),
    shouldLoadTrusted
      ? getTrustedCompanies(trustedEmployersConfig.maxCompanies, trustedEmployersConfig)
      : Promise.resolve([]),
  ]);

  return (
    <div className="min-h-screen relative z-10">
      <Suspense fallback={null}>
        <CompaniesBrowseModule
          initialCompanies={browseResult.companies}
          initialTotal={browseResult.total}
          industries={industries}
          sizes={sizes}
          trustedCompanies={trustedCompanies}
          heroSection={cmsPayload?.sections?.hero ?? null}
          trustedEmployersSection={trustedEmployersSection}
          researchGuideSection={cmsPayload?.sections?.research_guide ?? null}
          employerCtaSection={cmsPayload?.sections?.employer_cta ?? null}
        />
      </Suspense>
    </div>
  );
}
