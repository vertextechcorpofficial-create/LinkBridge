// src/app/(linkbridge)/linkbridge/admin/job-roles/page.tsx

import React from "react";
import type { Metadata } from "next";
import { MatchingIntelligenceDashboard } from "@/modules/vos-admin/role-matching";

export const metadata: Metadata = {
  title: "Role Matching Intelligence | LinkBridge Admin",
  description: "Manage standardized job roles, skills taxonomy, keywords, and matching rules.",
};

export default function JobRolesDashboardPage() {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 pb-24">
      <MatchingIntelligenceDashboard />
    </div>
  );
}
