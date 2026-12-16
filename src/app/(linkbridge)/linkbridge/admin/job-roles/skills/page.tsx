// src/app/(linkbridge)/linkbridge/admin/job-roles/skills/page.tsx

import React from "react";
import type { Metadata } from "next";
import { RoleSkillManager } from "@/modules/vos-admin/role-matching";

export const metadata: Metadata = {
  title: "Role Skills | LinkBridge Admin",
  description: "Manage core skills and matching weights for standardized roles.",
};

export default function RoleSkillsPage() {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 pb-24">
      <RoleSkillManager />
    </div>
  );
}
