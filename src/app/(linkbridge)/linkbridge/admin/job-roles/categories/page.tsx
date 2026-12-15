// src/app/(linkbridge)/linkbridge/admin/job-roles/categories/page.tsx

import React from "react";
import type { Metadata } from "next";
import { JobCategoryManager } from "@/modules/vos-admin/role-matching";

export const metadata: Metadata = {
  title: "Job Categories | LinkBridge Admin",
  description: "Manage standardized job categories for role matching.",
};

export default function JobCategoriesPage() {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 pb-24">
      <JobCategoryManager />
    </div>
  );
}
