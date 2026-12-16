// src/app/(linkbridge)/linkbridge/admin/job-roles/tester/page.tsx

import React from "react";
import type { Metadata } from "next";
import { MatchTestStudio } from "@/modules/vos-admin/role-matching";

export const metadata: Metadata = {
  title: "Match Test Studio | LinkBridge Admin",
  description: "Simulate candidate profiles and test role matching scores in real time.",
};

export default function MatchTesterPage() {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 pb-24">
      <MatchTestStudio />
    </div>
  );
}
