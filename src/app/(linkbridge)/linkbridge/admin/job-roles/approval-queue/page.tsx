// src/app/(linkbridge)/linkbridge/admin/job-roles/approval-queue/page.tsx

import React from "react";
import type { Metadata } from "next";
import { ApprovalQueuePanel } from "@/modules/vos-admin/role-matching";

export const metadata: Metadata = {
  title: "Role Approval Queue | LinkBridge Admin",
  description: "Review and approve suggested roles, keywords, and taxonomy additions.",
};

export default function ApprovalQueuePage() {
  return (
    <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden pb-24">
      <ApprovalQueuePanel />
    </div>
  );
}
