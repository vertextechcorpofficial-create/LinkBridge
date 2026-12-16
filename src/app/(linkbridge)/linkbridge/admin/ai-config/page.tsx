// src/app/(linkbridge)/linkbridge/admin/ai-config/page.tsx

import React from "react";
import type { Metadata } from "next";
import { AiModelConfigModule } from "@/modules/vos-admin/ai-config";

export const metadata: Metadata = {
  title: "AI & Model Configuration | LinkBridge Admin",
  description: "Configure AI providers, credentials, workload routing, and rate-limit failover.",
};

export default function AiModelConfigPage() {
  return (
    <div className="min-h-0 min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10 space-y-6">
      <AiModelConfigModule />
    </div>
  );
}
