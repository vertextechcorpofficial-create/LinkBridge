// src/app/(linkbridge)/linkbridge/freelancer/career-fairs/[eventId]/page.tsx
"use client";

import React from "react";
import { useParams } from "next/navigation";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { CareerFairLobbyView } from "@/modules/freelancer/career-fairs/components/CareerFairLobbyView";

export default function FreelancerCareerFairLobbyPage() {
  const params = useParams<{ eventId: string }>();
  const eventId = params?.eventId ?? "";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-background">
      <PortalPageHeader />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10">
        <CareerFairLobbyView eventId={eventId} />
      </main>
    </div>
  );
}
