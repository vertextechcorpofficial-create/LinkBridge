// src/app/(public)/about-us/page.tsx
import type { Metadata } from "next";
import AboutUs from "@/modules/about-us";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";
import { getPrimaryPlatformCompanyServer } from "@/modules/public/landing-content/server/public-bootstrap.server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "About Us | LinkBridge",
  description:
    "Learn about LinkBridge's mission to connect job seekers, verified employers, and partner schools across one trusted hiring ecosystem in the Philippines.",
  alternates: {
    canonical: "/about-us",
  },
};

export default async function AboutUsPage() {
  const [payload, initialCompany] = await Promise.all([
    getLandingPagePayload("about-us").catch(() => null),
    getPrimaryPlatformCompanyServer().catch(() => null),
  ]);

  return (
    <AboutUs
      initialCompany={initialCompany}
      liveStats={payload?.stats}
      whoWeServeSection={payload?.sections?.who_we_serve ?? null}
      trustCommitmentsSection={payload?.sections?.trust_commitments ?? null}
      ctaSection={payload?.sections?.cta ?? null}
    />
  );
}
