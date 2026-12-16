// src/app/(public)/contact-us/page.tsx
import type { Metadata } from "next";
import Contact from "@/modules/contact";
import { getContactCompany } from "@/modules/contact/server/getContactCompany";
import { getLandingPagePayload } from "@/modules/public/landing-content/server/landing-content.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact Us | LinkBridge",
  description:
    "Get in touch with the LinkBridge team for job seeker support, employer verification, or school partnerships.",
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
