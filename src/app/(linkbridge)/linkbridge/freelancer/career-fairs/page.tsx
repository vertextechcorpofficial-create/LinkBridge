// src/app/(linkbridge)/linkbridge/freelancer/career-fairs/page.tsx
"use client";

import React from "react";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { CareerFairsHubView } from "@/modules/freelancer/career-fairs/components/CareerFairsHubView";

export default function FreelancerCareerFairsPage() {
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <PortalPageHeader />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10">
        <CareerFairsHubView />
      </main>
    </div>
  );
}
