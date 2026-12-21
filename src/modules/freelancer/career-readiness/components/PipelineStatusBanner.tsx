"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Cpu, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReadinessPipelineStatus } from "../types/career-readiness.types";

interface PipelineStatusBannerProps {
  status: ReadinessPipelineStatus;
  fallbackReason?: string | null;
}

const STAGE_META: Record<
  Exclude<ReadinessPipelineStatus, "IDLE">,
  { title: string; subtitle: string; progress: number }
> = {
  ANALYZING_PROFILE: {
    title: "Analyzing profile & primary resume...",
    subtitle: "Extracting resume text and normalizing your evidenced competencies",
    progress: 33,
  },
  EVALUATING_TAXONOMY: {
    title: "Evaluating deterministic taxonomy & skill gaps...",
    subtitle: "Scoring required/preferred role competencies before AI invocation",
    progress: 66,
  },
  GENERATING_INSIGHTS: {
    title: "Generating monitored AI explanations...",
    subtitle: "Synthesizing gap insights and study recommendations via callGeminiMonitored()",
    progress: 88,
  },
  COMPLETED: {
    title: "Readiness analysis complete",
    subtitle: "Deterministic readiness score and monitored AI insights ready",
    progress: 100,
  },
  AI_UNAVAILABLE_FALLBACK: {
    title: "Deterministic scan complete (AI fallback active)",
    subtitle: "Your deterministic readiness score and skill gaps are shown below",
    progress: 100,
  },
};

export function PipelineStatusBanner({
  status,
  fallbackReason,
}: PipelineStatusBannerProps) {
  if (status === "IDLE") return null;

  const meta = STAGE_META[status];
  const isRunning =
    status === "ANALYZING_PROFILE" ||
    status === "EVALUATING_TAXONOMY" ||
    status === "GENERATING_INSIGHTS";

  return (
    <div
      className={cn(
        "rounded-xl border px-4 py-3 transition-colors",
        status === "AI_UNAVAILABLE_FALLBACK"
          ? "border-amber-500/40 bg-amber-500/10"
          : status === "COMPLETED"
            ? "border-emerald-500/30 bg-emerald-500/5"
            : "border-primary/30 bg-primary/5"
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          {isRunning ? (
            <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
          ) : status === "AI_UNAVAILABLE_FALLBACK" ? (
            <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          )}
          <div>
            <p className="text-sm font-medium text-foreground">{meta.title}</p>
            <p className="text-xs text-muted-foreground">
              {status === "AI_UNAVAILABLE_FALLBACK" && fallbackReason
                ? fallbackReason
                : meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
          <Cpu className="h-3.5 w-3.5" />
          <span>{status}</span>
        </div>
      </div>

      {isRunning && (
        <div className="mt-2.5 h-1.5 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-500 rounded-full"
            style={{ width: `${meta.progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
