// src/app/(public)/how-it-works/page.tsx
import { Suspense } from "react";
import HowItWorksModule from "@/modules/public/how-it-works";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";
import { Metadata } from "next";
import { resolveSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "How LinkBridge Works — Role-Based Process Roadmap",
  description:
    "Explore the step-by-step onboarding, verification, and activity roadmaps for Job Seekers, Employers, and Schools on LinkBridge.",
  openGraph: {
    title: "How LinkBridge Works | Step-by-Step Platform Roadmap",
    description:
      "Discover how LinkBridge connects verified job seekers, hiring companies, and academic institutions in a secure ecosystem.",
    url: `${resolveSiteUrl()}/how-it-works`,
    siteName: "LinkBridge",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "How LinkBridge Works — Process Roadmap",
    description: "Learn how to register, verify credentials, and connect on LinkBridge.",
  },
  alternates: {
    canonical: "/how-it-works",
  },
};

export default async function HowItWorksPage() {
  const payload = await getLandingPagePayload("how-it-works").catch(() => null);

  return (
    <Suspense>
      <HowItWorksModule
        heroSection={payload?.sections?.hero ?? null}
        roleMetaSection={payload?.sections?.role_meta ?? null}
        dbFaqs={payload?.faqs}
        dbRoleSteps={payload?.roleSteps}
      />
    </Suspense>
  );
}
