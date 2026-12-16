// src/app/(linkbridge)/linkbridge/admin/landing-content/page.tsx
import type { Metadata } from "next";
import { LandingContentModule } from "@/modules/vos-admin/landing-content";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Landing Pages CMS | LinkBridge Admin",
  description: "Manage public landing page sections, FAQs, and role onboarding steps.",
};

export default function AdminLandingContentPage() {
  return (
    <div className="min-h-0 min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden">
      <div className="pb-12">
        <LandingContentModule />
      </div>
    </div>
  );
}
