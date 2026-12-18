// src/app/(linkbridge)/linkbridge/admin/career-fairs/page.tsx
import React from "react";
import { AdminCareerFairsPage } from "@/modules/vos-admin/career-fairs/AdminCareerFairsPage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Career Fairs | VOS Admin",
  description:
    "Host platform-wide industry career fairs and audit campus hiring events across partner schools.",
};

export default function Page() {
  return (
    <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10">
      <AdminCareerFairsPage />
    </main>
  );
}
