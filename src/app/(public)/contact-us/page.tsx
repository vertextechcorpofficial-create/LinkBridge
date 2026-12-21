// src/app/(public)/contact-us/page.tsx
import type { Metadata } from "next";
import Contact from "@/modules/contact";
import { getContactCompany } from "@/modules/contact/server/getContactCompany";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us | LinkBridge",
  description:
    "Get in touch with the LinkBridge support team for job seeker assistance, employer compliance verification, or academic school partnerships.",
  alternates: {
    canonical: "/contact-us",
  },
};

export default async function ContactPage() {
  const [company, cmsPayload] = await Promise.all([
    getContactCompany().catch(() => null),
    getLandingPagePayload("contact-us").catch(() => null),
  ]);

  return (
    <Contact
      initialCompany={company}
      heroSection={cmsPayload?.sections?.hero ?? null}
      ctaSection={cmsPayload?.sections?.cta ?? null}
      dbFaqs={cmsPayload?.faqs}
    />
  );
}
