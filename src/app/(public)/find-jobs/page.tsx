// src/app/(public)/find-jobs/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import FindJobsModule from "@/modules/public/find-jobs";
import { getPublicJobs } from "@/app/api/public/find-jobs/route";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";
import type { PublicJobPosting, PopularPreset } from "@/modules/public/find-jobs/types";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Find Jobs & Career Opportunities | LinkBridge",
  description:
    "Explore active job listings, remote roles, and full-time career opportunities across verified employers in the Philippines on LinkBridge.",
  alternates: {
    canonical: "/find-jobs",
  },
};

export default async function FindJobsPage() {
  let initialJobs: PublicJobPosting[] = [];
  let initialTotal = 0;
  let initialTotalPages = 1;
  let initialPopularPresets: PopularPreset[] = [];

  const [jobsRes, cmsPayload] = await Promise.all([
    getPublicJobs({ limit: 12, page: 1 }).catch((err) => {
      console.error("Error loading server jobs:", err);
      return null;
    }),
    getLandingPagePayload("find-jobs").catch(() => null),
  ]);

  if (jobsRes) {
    initialJobs = jobsRes.data || [];
    initialTotal = jobsRes.meta?.total || 0;
    initialTotalPages = jobsRes.meta?.totalPages || 1;
    initialPopularPresets = jobsRes.meta?.popularPresets || [];
  }

  return (
    <Suspense fallback={null}>
      <FindJobsModule
        initialJobs={initialJobs}
        initialTotal={initialTotal}
        initialTotalPages={initialTotalPages}
        initialPopularPresets={initialPopularPresets}
        heroSection={cmsPayload?.sections?.hero ?? null}
        employerCtaSection={cmsPayload?.sections?.employer_cta ?? null}
      />
    </Suspense>
  );
}
