// src/app/linkbridge/client/how-it-works/page.tsx
import { Suspense } from "react";
import { cookies } from "next/headers";
import HowItWorksModule from "@/modules/public/how-it-works";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "How LinkBridge Works — Employer Guide",
  description: "Learn how to verify your company, post vacancies, screen candidates, and hire top talent on LinkBridge.",
};

export default async function ClientHowItWorksPage() {
  const cookieStore = await cookies();
  const hasSession = Boolean(cookieStore.get("vos_sync_access_token")?.value);

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center p-12 text-center text-xs text-muted-foreground">
          Loading Employer Guide...
        </div>
      }
    >
      <HowItWorksModule
        defaultRole="employer"
        singleRoleMode={true}
        authenticatedCta={
          hasSession
            ? { label: "Go to Dashboard", route: "/linkbridge/client/dashboard" }
            : undefined
        }
      />
    </Suspense>
  );
}
