// src/app/(linkbridge)/linkbridge/admin/gemini-monitoring/page.tsx

import React from "react";
import type { Metadata } from "next";
import { GeminiMonitoringDashboard } from "@/modules/vos-admin/gemini-monitoring";

export const metadata: Metadata = {
  title: "Gemini API Monitoring | LinkBridge Admin",
  description: "Monitor AI request latency, token usage, quota limits, and audit logs.",
};

export default function GeminiMonitoringPage() {
  return (
    <div className="min-h-0 min-w-0 w-full flex-1 overflow-y-auto overflow-x-hidden p-4 sm:p-8 bg-secondary/10 space-y-6">
      <GeminiMonitoringDashboard />
    </div>
  );
}
