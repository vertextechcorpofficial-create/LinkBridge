// src/app/(linkbridge)/linkbridge/admin/job-roles/keywords/page.tsx

import React from "react";
import type { Metadata } from "next";
import { SearchKeywordManager } from "@/modules/vos-admin/role-matching";

export const metadata: Metadata = {
  title: "Search Keywords | LinkBridge Admin",
  description: "Manage role-matching search keywords and aliases.",
};

export default function SearchKeywordsPage() {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 pb-24">
      <SearchKeywordManager />
    </div>
  );
}
