// src/app/(linkbridge)/linkbridge/admin/job-roles/roles/page.tsx

import React from "react";
import type { Metadata } from "next";
import { StandardRoleManager } from "@/modules/vos-admin/role-matching";

export const metadata: Metadata = {
  title: "Standard Roles | LinkBridge Admin",
  description: "Manage canonical standard job roles for matching intelligence.",
};

export default function StandardRolesPage() {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 pb-24">
      <StandardRoleManager />
    </div>
  );
}
