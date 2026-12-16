// src/modules/vos-admin/landing-content/components/FeaturedJobsConfigurator.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Check,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { AdminEligibleJob } from "@/app/api/vos-admin/landing-content/jobs/route";
import {
  parseFeaturedJobsShowcaseConfig,
  parseHeroFloatingJobsConfig,
  type FeaturedJobsSelectionMode,
} from "@/modules/public/landing-content/types";

interface FeaturedJobsConfiguratorProps {
  variant: "floating" | "grid";
  contentJsonText: string;
  onChangeContentJsonText: (nextJsonText: string) => void;
}

const MODE_OPTIONS: Array<{
  value: FeaturedJobsSelectionMode;
  label: string;
  description: string;
}> = [
  {
    value: "auto",
    label: "Automatic",
    description: "Shows the newest active jobs from verified employers.",
  },
  {
    value: "pinned_first",
    label: "Pinned + Auto-fill",
    description: "Shows your selected jobs first, then fills remaining slots automatically.",
  },
  {
    value: "curated",
    label: "Curated Only",
    description: "Shows only the active verified-employer jobs you select below.",
  },
];

const FLOATING_SLOT_LABELS = ["Top-Left", "Top-Right", "Bottom-Left"];

// Client-side session cache so switching between CMS sections does not re-fetch every time
let cachedEligibleJobs: AdminEligibleJob[] | null = null;

function safeParseObject(jsonText: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(jsonText || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function FeaturedJobsConfigurator({
  variant,
  contentJsonText,
  onChangeContentJsonText,
}: FeaturedJobsConfiguratorProps) {
  const isFloating = variant === "floating";
  const maxAllowed = isFloating ? 3 : 12;

  const [jobs, setJobs] = useState<AdminEligibleJob[]>(() => cachedEligibleJobs ?? []);
  const [loading, setLoading] = useState(() => cachedEligibleJobs === null);
  const [searchQuery, setSearchQuery] = useState("");

  const rawJson = useMemo(() => safeParseObject(contentJsonText), [contentJsonText]);
  const floatingConfig = useMemo(() => parseHeroFloatingJobsConfig(rawJson), [rawJson]);
  const gridConfig = useMemo(() => parseFeaturedJobsShowcaseConfig(rawJson), [rawJson]);

  const selectionMode = isFloating ? floatingConfig.selectionMode : gridConfig.selectionMode;
  const selectedIds = isFloating ? floatingConfig.featuredJobIds : gridConfig.featuredJobIds;
  const maxItems = isFloating ? floatingConfig.maxFloatingJobs : gridConfig.maxJobs;

  useEffect(() => {
    if (cachedEligibleJobs !== null) return;
    let cancelled = false;

    fetch("/api/vos-admin/landing-content/jobs", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok) {
          toast.error(data.error || "Could not load active verified jobs.");
          return;
        }
        const list = Array.isArray(data.jobs) ? (data.jobs as AdminEligibleJob[]) : [];
        cachedEligibleJobs = list;
        setJobs(list);
      })
      .catch(() => {
        if (!cancelled) toast.error("Network error while loading active verified jobs.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefreshJobs = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/vos-admin/landing-content/jobs?refresh=1", {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not refresh active verified jobs.");
        return;
      }
      const list = Array.isArray(data.jobs) ? (data.jobs as AdminEligibleJob[]) : [];
      cachedEligibleJobs = list;
      setJobs(list);
      toast.success(
        `Loaded ${list.length} active ${list.length === 1 ? "job" : "jobs"} from verified employers.`
      );
    } catch {
      toast.error("Network error while refreshing active verified jobs.");
    } finally {
      setLoading(false);
    }
  };

  const patchJson = (updates: Record<string, unknown>) => {
    const nextPayload: Record<string, unknown> = {
      ...rawJson,
      ...updates,
    };
    onChangeContentJsonText(JSON.stringify(nextPayload, null, 2));
  };

  const setSelectionMode = (mode: FeaturedJobsSelectionMode) => {
    patchJson(isFloating ? { floatingJobsMode: mode } : { selectionMode: mode });
  };

  const setSelectedJobIds = (ids: number[], modeOverride?: FeaturedJobsSelectionMode) => {
    if (isFloating) {
      patchJson({
        floatingJobIds: ids,
        ...(modeOverride ? { floatingJobsMode: modeOverride } : {}),
      });
    } else {
      patchJson({
        featuredJobIds: ids,
        ...(modeOverride ? { selectionMode: modeOverride } : {}),
      });
    }
  };

  const jobsById = useMemo(() => new Map(jobs.map((j) => [j.jobId, j])), [jobs]);
  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return jobs;
    return jobs.filter(
      (j) =>
        j.jobTitle.toLowerCase().includes(q) ||
        j.companyName.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q) ||
        String(j.jobId).includes(q)
    );
  }, [jobs, searchQuery]);

  const handleToggleJob = (jobId: number) => {
    if (selectedSet.has(jobId)) {
      setSelectedJobIds(selectedIds.filter((id) => id !== jobId));
      return;
    }

    if (isFloating && selectedIds.length >= 3) {
      toast.info("Floating hero supports up to 3 job slots", {
        description: "Remove one of the 3 selected jobs first, or reorder them below.",
      });
      return;
    }

    const nextMode: FeaturedJobsSelectionMode | undefined =
      selectionMode === "auto" ? "curated" : undefined;

    if (selectionMode === "auto") {
      toast.info("Switched to Curated Only mode", {
        description:
          "Only your picked active jobs will appear. Switch to Pinned + Auto-fill if you also want newest verified jobs appended.",
      });
    }

    setSelectedJobIds([...selectedIds, jobId], nextMode);
  };

  const handleMoveJob = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= selectedIds.length) return;
    const next = [...selectedIds];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setSelectedJobIds(next);
  };

  return (
    <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 sm:p-5 space-y-5 wrap-anywhere">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Briefcase className="w-3.5 h-3.5" />
            <span>
              {isFloating
                ? "Hero Floating Job Cards Configuration"
                : "Featured Opportunities Configuration"}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isFloating
              ? "Configure the floating job cards beside the homepage headline. Only ACTIVE jobs from verified, public employers are eligible."
              : "Choose which ACTIVE jobs from verified, public employers appear in Featured Opportunities and toggle which card details are shown."}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefreshJobs}
          disabled={loading}
          className="h-8 rounded-lg text-xs cursor-pointer"
          title="Reload eligible active jobs from verified employers"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Reload Jobs
        </Button>
      </div>

      {/* Master toggle for Hero Floating Cards */}
      {isFloating && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5">
          <div>
            <Label htmlFor="show-floating-jobs" className="text-xs font-semibold cursor-pointer">
              Show Floating Job Cards
            </Label>
            <p className="text-[11px] text-muted-foreground">
              Display floating job preview cards beside the hero headline on wide screens (1400px+).
            </p>
          </div>
          <Switch
            id="show-floating-jobs"
            checked={floatingConfig.showFloatingJobs}
            onCheckedChange={(v) => patchJson({ showFloatingJobs: v })}
          />
        </div>
      )}

      {(!isFloating || floatingConfig.showFloatingJobs) && (
        <>
          {/* Selection Mode */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold">Selection Mode</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MODE_OPTIONS.map((opt) => {
                const active = selectionMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setSelectionMode(opt.value)}
                    className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? "bg-primary/10 border-primary text-foreground shadow-xs"
                        : "bg-background border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{opt.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-primary shrink-0" />}
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-1 leading-snug">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Max Count & Card Details Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5 rounded-xl border border-border bg-background p-3">
              <Label
                className="text-xs font-semibold"
                title={
                  isFloating
                    ? "Maximum floating cards to show (1 to 3)"
                    : "Maximum featured jobs to display in the grid (1 to 12)"
                }
              >
                {isFloating ? "Max Floating Cards (1–3)" : "Max Featured Jobs (1–12)"}
              </Label>
              <Input
                type="number"
                min={1}
                max={maxAllowed}
                value={maxItems}
                onChange={(e) => {
                  const clamped = Math.min(
                    Math.max(Number(e.target.value) || 1, 1),
                    maxAllowed
                  );
                  patchJson(isFloating ? { maxFloatingJobs: clamped } : { maxJobs: clamped });
                }}
                className="rounded-xl text-xs bg-background"
              />
              <p className="text-[11px] text-muted-foreground">
                {isFloating
                  ? "Maps to Top-Left, Top-Right, and Bottom-Left hero slots."
                  : "Shown in a responsive 2-column grid on desktop."}
              </p>
            </div>

            <div className="space-y-2.5 rounded-xl border border-border bg-background p-3">
              <Label className="text-xs font-semibold">Card Details to Show</Label>

              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor={`${variant}-show-posted`}
                  className="text-[11px] font-medium cursor-pointer"
                  title="Show or hide how long ago the job was posted (e.g. Posted 13d ago)"
                >
                  Posted date / age
                </Label>
                <Switch
                  id={`${variant}-show-posted`}
                  checked={isFloating ? floatingConfig.showPostedDate : gridConfig.showPostedDate}
                  onCheckedChange={(v) =>
                    patchJson(isFloating ? { showFloatingPostedDate: v } : { showPostedDate: v })
                  }
                />
              </div>

              {isFloating && (
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="floating-show-company"
                    className="text-[11px] font-medium cursor-pointer"
                    title="Show or hide the hiring company name on floating cards"
                  >
                    Company name
                  </Label>
                  <Switch
                    id="floating-show-company"
                    checked={floatingConfig.showCompany}
                    onCheckedChange={(v) => patchJson({ showFloatingCompany: v })}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor={`${variant}-show-salary`}
                  className="text-[11px] font-medium cursor-pointer"
                  title="Show or hide the salary range / Negotiable label"
                >
                  Salary / compensation
                </Label>
                <Switch
                  id={`${variant}-show-salary`}
                  checked={isFloating ? floatingConfig.showSalary : gridConfig.showSalary}
                  onCheckedChange={(v) =>
                    patchJson(isFloating ? { showFloatingSalary: v } : { showSalary: v })
                  }
                />
              </div>

              {!isFloating && (
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="grid-show-skills"
                    className="text-[11px] font-medium cursor-pointer"
                    title="Show or hide skill tags on featured job cards"
                  >
                    Skill tags
                  </Label>
                  <Switch
                    id="grid-show-skills"
                    checked={gridConfig.showSkills}
                    onCheckedChange={(v) => patchJson({ showSkills: v })}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Searchable Active Verified Job Picker (always visible) */}
          <div className="space-y-3 pt-2 border-t border-border/70">
            <div className="flex items-center justify-between gap-2">
              <div>
                <Label className="text-xs font-semibold">
                  {selectionMode === "curated"
                    ? "Selected Active Jobs (Shown Exclusively)"
                    : selectionMode === "pinned_first"
                      ? "Pinned Active Jobs (Shown First, Then Auto-Fill)"
                      : "Pick Active Jobs to Show"}
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  {selectionMode === "auto"
                    ? "Automatic mode shows the newest active jobs from verified employers. Click Add on any job below to curate your exact list."
                    : "Only ACTIVE jobs from verified, public employers can be shown. Inactive or unverified jobs are skipped automatically."}
                </p>
              </div>
              <Badge variant="secondary" className="text-[11px] shrink-0">
                {selectedIds.length}
                {isFloating ? " / 3" : ""} selected
              </Badge>
            </div>

            {selectedIds.length > 0 ? (
              <div className="space-y-1.5">
                {selectedIds.map((jobId, idx) => {
                  const info = jobsById.get(jobId);
                  const slotLabel = isFloating ? FLOATING_SLOT_LABELS[idx] : undefined;
                  return (
                    <div
                      key={jobId}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border bg-background text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] font-bold text-muted-foreground shrink-0">
                          #{idx + 1}
                        </span>
                        {slotLabel && (
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {slotLabel}
                          </Badge>
                        )}
                        <div className="min-w-0">
                          <span className="font-semibold text-foreground truncate block">
                            {info ? info.jobTitle : `Job ID #${jobId}`}
                          </span>
                          {info ? (
                            <span className="text-[11px] text-muted-foreground truncate block">
                              {info.companyName} • {info.salary} • {info.posted}
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-600">
                              Inactive or employer unverified — will be skipped publicly
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={idx === 0}
                          onClick={() => handleMoveJob(idx, -1)}
                          className="h-7 w-7 cursor-pointer"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={idx === selectedIds.length - 1}
                          onClick={() => handleMoveJob(idx, 1)}
                          className="h-7 w-7 cursor-pointer"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleToggleJob(jobId)}
                          className="h-7 w-7 text-muted-foreground hover:text-destructive cursor-pointer"
                          title="Remove from list"
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-background/60 px-3 py-3 text-xs text-muted-foreground text-center">
                {selectionMode === "curated"
                  ? "No jobs selected yet — pick active verified-employer jobs below."
                  : "No specific jobs pinned yet — showing newest active jobs from verified employers automatically."}
              </div>
            )}

            {/* Searchable List */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search active verified jobs by title, company, or location..."
                  className="pl-8 rounded-xl text-xs bg-background"
                />
              </div>

              <div className="max-h-56 overflow-y-auto rounded-xl border border-border bg-background divide-y divide-border/60">
                {loading ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading active jobs from verified employers...
                  </div>
                ) : filteredJobs.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    No matching active jobs from verified employers found.
                  </div>
                ) : (
                  filteredJobs.map((job) => {
                    const isSelected = selectedSet.has(job.jobId);
                    return (
                      <div
                        key={job.jobId}
                        className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-muted/40 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-foreground truncate">
                              {job.jobTitle}
                            </span>
                            <ShieldCheck
                              className="w-3.5 h-3.5 text-emerald-500 shrink-0"
                              aria-label="Verified Employer"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                            <span className="truncate">{job.companyName}</span>
                            <span>•</span>
                            <span>{job.salary}</span>
                            <span>•</span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              <Clock className="w-3 h-3" />
                              {job.posted}
                            </span>
                          </div>
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant={isSelected ? "secondary" : "outline"}
                          onClick={() => handleToggleJob(job.jobId)}
                          className="h-7 px-2.5 rounded-lg text-[11px] shrink-0 cursor-pointer"
                        >
                          {isSelected ? (
                            <>
                              <Check className="w-3 h-3 mr-1" />
                              Selected
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3 mr-1" />
                              Add
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
