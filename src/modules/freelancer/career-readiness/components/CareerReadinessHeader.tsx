"use client";

import React from "react";
import Link from "next/link";
import { Briefcase, ExternalLink, FileText, Loader2, RefreshCw, Sparkles, Target } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { cn } from "@/lib/utils";
import type {
  CanonicalRoleTarget,
  JobTarget,
  PrimaryResumeSummary,
  ReadinessPipelineStatus,
  TargetType,
} from "../types/career-readiness.types";

interface CareerReadinessHeaderProps {
  mode: "page" | "modal";
  locked: boolean;
  primaryResume: PrimaryResumeSummary | null;
  quotaRemainingToday: number;
  targetType: TargetType;
  selectedTargetId: string;
  roles: CanonicalRoleTarget[];
  savedJobs: JobTarget[];
  activeJobs: JobTarget[];
  status: ReadinessPipelineStatus;
  hasResult: boolean;
  onTargetTypeChange: (type: TargetType) => void;
  onSelectedTargetChange: (id: string) => void;
  onRunScan: (forceRefresh?: boolean) => void;
  onCloseModal?: () => void;
}

export function CareerReadinessHeader({
  mode,
  locked,
  primaryResume,
  quotaRemainingToday,
  targetType,
  selectedTargetId,
  roles,
  savedJobs,
  activeJobs,
  status,
  hasResult,
  onTargetTypeChange,
  onSelectedTargetChange,
  onRunScan,
  onCloseModal,
}: CareerReadinessHeaderProps) {
  const isScanning =
    status === "ANALYZING_PROFILE" ||
    status === "EVALUATING_TAXONOMY" ||
    status === "GENERATING_INSIGHTS";

  const roleOptions = React.useMemo(
    () =>
      roles.map((r) => ({
        value: String(r.role_id),
        label: r.category_name
          ? `${r.role_name} (${r.category_name})`
          : r.role_name,
      })),
    [roles]
  );

  const jobOptions = React.useMemo(() => {
    const saved = savedJobs.map((j) => ({
      value: String(j.job_id),
      label: `★ Saved: ${j.job_title}${j.company_name ? ` — ${j.company_name}` : ""}`,
    }));
    const active = activeJobs.map((j) => ({
      value: String(j.job_id),
      label: `${j.job_title}${j.company_name ? ` — ${j.company_name}` : ""}`,
    }));
    return [...saved, ...active];
  }, [savedJobs, activeJobs]);

  const currentOptions = targetType === "ROLE" ? roleOptions : jobOptions;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/80 backdrop-blur-md p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              AI Career Readiness &amp; Resume Gap Analyzer
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Compare your profile and primary resume against canonical role skills or active jobs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {primaryResume && (
            <Badge variant="secondary" className="gap-1.5 py-1 px-2.5 text-xs font-medium">
              <FileText className="h-3.5 w-3.5 text-primary" />
              <span className="max-w-[180px] truncate">
                {primaryResume.file_name || "Primary Resume"}
              </span>
            </Badge>
          )}
          <Badge variant="outline" className="py-1 px-2.5 text-xs font-normal text-muted-foreground">
            AI Quota: {quotaRemainingToday}/20 today
          </Badge>
          {mode === "modal" && (
            <Button variant="ghost" size="sm" asChild onClick={onCloseModal}>
              <Link href="/linkbridge/freelancer/career-readiness" className="gap-1.5 text-xs">
                Full Workspace
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {!locked && (
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3 pt-2 border-t border-border/60">
          {/* Mode Switcher */}
          <div className="inline-flex rounded-xl border bg-muted/40 p-1 shrink-0">
            <button
              type="button"
              onClick={() => onTargetTypeChange("ROLE")}
              disabled={isScanning}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                targetType === "ROLE"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Target className="h-3.5 w-3.5" />
              Canonical Roles ({roles.length})
            </button>
            <button
              type="button"
              onClick={() => onTargetTypeChange("JOB")}
              disabled={isScanning}
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                targetType === "JOB"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Briefcase className="h-3.5 w-3.5" />
              Saved &amp; Jobs ({savedJobs.length + activeJobs.length})
            </button>
          </div>

          {/* Searchable Target Switcher */}
          <div className="flex-1 min-w-0">
            <SearchableSelect
              options={currentOptions}
              value={selectedTargetId}
              onValueChange={onSelectedTargetChange}
              placeholder={
                targetType === "ROLE"
                  ? "Select a canonical target role..."
                  : "Select a saved or active job posting..."
              }
              ariaLabel="Select target role or job"
              disabled={isScanning || currentOptions.length === 0}
            />
          </div>

          {/* Scan / Re-Scan CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              onClick={() => onRunScan(false)}
              disabled={isScanning || !selectedTargetId}
              className="gap-2 font-semibold"
            >
              {isScanning ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isScanning ? "Analyzing..." : hasResult ? "Analyze Target" : "Run Readiness Scan"}
            </Button>

            {hasResult && !isScanning && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => onRunScan(true)}
                title="Force fresh re-scan"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
