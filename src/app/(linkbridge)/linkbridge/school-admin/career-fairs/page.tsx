// src/app/(linkbridge)/linkbridge/school-admin/career-fairs/page.tsx
import React from "react";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { SchoolCareerFairsPage } from "@/modules/school-admin/career-fairs/SchoolCareerFairsPage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Career Fairs | School Admin",
  description:
    "Schedule campus career fairs, invite verified partner employers, and mobilize registered student cohorts.",
};

export default async function Page() {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <PortalPageHeader />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10">
        <SchoolCareerFairsPage />
      </main>
    </div>
  );
}
