// src/modules/vos-admin/landing-content/components/TrustedEmployersConfigurator.tsx
"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Briefcase,
  Building2,
  Check,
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
import type { TrustedCompany } from "@/modules/public/company-profile/types";
import {
  parseTrustedEmployersConfig,
  type TrustedEmployersConfig,
  type TrustedEmployersSelectionMode,
} from "@/modules/public/landing-content/types";

interface TrustedEmployersConfiguratorProps {
  contentJsonText: string;
  onChangeContentJsonText: (nextJsonText: string) => void;
  showMarqueeControls: boolean;
  defaultMaxCompanies?: number;
}

const MODE_OPTIONS: Array<{
  value: TrustedEmployersSelectionMode;
  label: string;
  description: string;
}> = [
  {
    value: "auto",
    label: "Automatic",
    description: "Shows verified, public, active employers sorted by active openings.",
  },
  {
    value: "pinned_first",
    label: "Pinned + Auto-fill",
    description: "Displays your selected employers first, then fills remaining slots automatically.",
  },
  {
    value: "curated",
    label: "Curated Only",
    description: "Displays only the verified employers you explicitly select below.",
  },
];

// Lightweight client-side session cache so switching between CMS sections does not re-fetch every time
let cachedEligibleCompanies: TrustedCompany[] | null = null;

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

export function TrustedEmployersConfigurator({
  contentJsonText,
  onChangeContentJsonText,
  showMarqueeControls,
  defaultMaxCompanies = 20,
}: TrustedEmployersConfiguratorProps) {
  const [companies, setCompanies] = useState<TrustedCompany[]>(
    () => cachedEligibleCompanies ?? []
  );
  const [loading, setLoading] = useState(() => cachedEligibleCompanies === null);
  const [searchQuery, setSearchQuery] = useState("");

  const rawJson = useMemo(() => safeParseObject(contentJsonText), [contentJsonText]);
  const config = useMemo(
    () => parseTrustedEmployersConfig(rawJson, { maxCompanies: defaultMaxCompanies }),
    [rawJson, defaultMaxCompanies]
  );

  useEffect(() => {
    if (cachedEligibleCompanies !== null) return;
    let cancelled = false;

    fetch("/api/vos-admin/landing-content/companies", { cache: "no-store" })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (!ok) {
          toast.error(data.error || "Could not load verified employers.");
          return;
        }
        const list = Array.isArray(data.companies) ? (data.companies as TrustedCompany[]) : [];
        cachedEligibleCompanies = list;
        setCompanies(list);
      })
      .catch(() => {
        if (!cancelled) toast.error("Network error while loading verified employers.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRefreshCompanies = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/vos-admin/landing-content/companies?refresh=1", {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Could not refresh verified employers.");
        return;
      }
      const list = Array.isArray(data.companies) ? (data.companies as TrustedCompany[]) : [];
      cachedEligibleCompanies = list;
      setCompanies(list);
      toast.success(`Loaded ${list.length} eligible verified ${list.length === 1 ? "employer" : "employers"}.`);
    } catch {
      toast.error("Network error while refreshing verified employers.");
    } finally {
      setLoading(false);
    }
  };

  const updateConfig = (patch: Partial<TrustedEmployersConfig>) => {
    const nextConfig: TrustedEmployersConfig = {
      ...config,
      ...patch,
    };
    const nextPayload: Record<string, unknown> = {
      ...rawJson,
      selectionMode: nextConfig.selectionMode,
      featuredCompanyIds: nextConfig.featuredCompanyIds,
      onlyWithActiveJobs: nextConfig.onlyWithActiveJobs,
      maxCompanies: nextConfig.maxCompanies,
    };
    if (showMarqueeControls) {
      nextPayload.minToAnimate = nextConfig.minToAnimate;
      nextPayload.minForTwoRows = Math.max(nextConfig.minToAnimate + 2, nextConfig.minForTwoRows);
      nextPayload.hideWhenEmpty = nextConfig.hideWhenEmpty;
    }
    onChangeContentJsonText(JSON.stringify(nextPayload, null, 2));
  };

  const companiesById = useMemo(
    () => new Map(companies.map((c) => [c.companyId, c])),
    [companies]
  );

  const selectedIdsSet = useMemo(
    () => new Set(config.featuredCompanyIds),
    [config.featuredCompanyIds]
  );

  const filteredCompanies = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return companies;
    return companies.filter(
      (c) =>
        c.companyName.toLowerCase().includes(q) ||
        (c.industryName || "").toLowerCase().includes(q) ||
        c.companyCode.toLowerCase().includes(q) ||
        String(c.companyId).includes(q)
    );
  }, [companies, searchQuery]);

  const handleToggleCompany = (companyId: number) => {
    if (selectedIdsSet.has(companyId)) {
      updateConfig({
        featuredCompanyIds: config.featuredCompanyIds.filter((id) => id !== companyId),
      });
    } else {
      const nextMode: TrustedEmployersSelectionMode =
        config.selectionMode === "auto" ? "curated" : config.selectionMode;
      if (config.selectionMode === "auto") {
        toast.info("Switched to Curated Only mode", {
          description: "Only the employers you select will be displayed. Switch to Pinned + Auto-fill if you also want other verified employers appended.",
        });
      }
      updateConfig({
        selectionMode: nextMode,
        featuredCompanyIds: [...config.featuredCompanyIds, companyId],
      });
    }
  };

  const handleMoveCompany = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= config.featuredCompanyIds.length) return;
    const next = [...config.featuredCompanyIds];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateConfig({ featuredCompanyIds: next });
  };

  return (
    <div className="rounded-2xl border border-primary/20 bg-primary/[0.03] p-4 sm:p-5 space-y-5 wrap-anywhere">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Building2 className="w-3.5 h-3.5" />
            <span>Employer Showcase Configuration</span>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Control which verified, public, active companies appear here and how the strip behaves when few companies are listed.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRefreshCompanies}
          disabled={loading}
          className="h-8 rounded-lg text-xs cursor-pointer"
          title="Reload eligible verified companies from the database"
        >
          <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Reload Employers
        </Button>
      </div>

      {/* Selection Mode */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold">Selection Mode</Label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {MODE_OPTIONS.map((opt) => {
            const active = config.selectionMode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateConfig({ selectionMode: opt.value })}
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

      {/* Rules & Thresholds */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
        <div className="space-y-1.5">
          <Label className="text-xs" title="Maximum number of employers displayed in this section">
            Max Employers
          </Label>
          <Input
            type="number"
            min={1}
            max={50}
            value={config.maxCompanies}
            onChange={(e) =>
              updateConfig({ maxCompanies: Math.min(Math.max(Number(e.target.value) || 1, 1), 50) })
            }
            className="rounded-xl text-xs bg-background"
          />
        </div>

        {showMarqueeControls && (
          <>
            <div className="space-y-1.5">
              <Label
                className="text-xs"
                title="Below this count, companies render as a calm centered static row without repeating"
              >
                Animate Marquee At
              </Label>
              <Input
                type="number"
                min={2}
                max={20}
                value={config.minToAnimate}
                onChange={(e) =>
                  updateConfig({
                    minToAnimate: Math.min(Math.max(Number(e.target.value) || 6, 2), 20),
                  })
                }
                className="rounded-xl text-xs bg-background"
              />
            </div>

            <div className="space-y-1.5">
              <Label
                className="text-xs"
                title="Minimum unique employers required before splitting across two opposing marquee rows"
              >
                Two Rows At
              </Label>
              <Input
                type="number"
                min={4}
                max={30}
                value={config.minForTwoRows}
                onChange={(e) =>
                  updateConfig({
                    minForTwoRows: Math.min(Math.max(Number(e.target.value) || 10, 4), 30),
                  })
                }
                className="rounded-xl text-xs bg-background"
              />
            </div>
          </>
        )}

        <div className="flex flex-col justify-center gap-2.5 rounded-xl border border-border bg-background px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <Label
              htmlFor="only-active-jobs"
              className="text-[11px] font-medium cursor-pointer"
              title="Only display employers that currently have at least one active job posting"
            >
              Active jobs only
            </Label>
            <Switch
              id="only-active-jobs"
              checked={config.onlyWithActiveJobs}
              onCheckedChange={(v) => updateConfig({ onlyWithActiveJobs: v })}
            />
          </div>

          {showMarqueeControls && (
            <div className="flex items-center justify-between gap-2">
              <Label
                htmlFor="hide-when-empty"
                className="text-[11px] font-medium cursor-pointer"
                title="Hide this entire section automatically if no eligible employers match"
              >
                Hide if empty
              </Label>
              <Switch
                id="hide-when-empty"
                checked={config.hideWhenEmpty}
                onCheckedChange={(v) => updateConfig({ hideWhenEmpty: v })}
              />
            </div>
          )}
        </div>
      </div>

      {/* Company Picker — always visible so admins can pick companies directly */}
      <div className="space-y-3 pt-2 border-t border-border/70">
        <div className="flex items-center justify-between gap-2">
          <div>
            <Label className="text-xs font-semibold">
              {config.selectionMode === "curated"
                ? "Selected Employers (Shown Exclusively)"
                : config.selectionMode === "pinned_first"
                  ? "Pinned Employers (Shown First, Then Auto-Fill)"
                  : "Pick Companies to Show"}
            </Label>
            <p className="text-[11px] text-muted-foreground">
              {config.selectionMode === "auto"
                ? "Automatic mode currently shows all verified, public, active employers. Click Add on any company below to show only your picks (Curated Only), or choose Pinned + Auto-fill above."
                : config.selectionMode === "pinned_first"
                  ? "Your selected employers appear first, then remaining slots up to Max Employers are auto-filled with other verified employers. Choose Curated Only to show only your picks."
                  : "Only the verified, public, active employers selected below will appear on the public page. Reorder them and click Save Section."}
            </p>
          </div>
          <Badge variant="secondary" className="text-[11px] shrink-0">
            {config.featuredCompanyIds.length} selected
          </Badge>
        </div>

        {/* Selected Ordered List */}
        {config.featuredCompanyIds.length > 0 ? (
          <div className="space-y-1.5">
            {config.featuredCompanyIds.map((companyId, idx) => {
              const info = companiesById.get(companyId);
              return (
                <div
                  key={companyId}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border bg-background text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-bold text-muted-foreground w-5 shrink-0">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-foreground truncate">
                      {info ? info.companyName : `Company ID #${companyId}`}
                    </span>
                    {info ? (
                      <Badge variant="outline" className="text-[10px] shrink-0">
                        {info.activeJobs} {info.activeJobs === 1 ? "job" : "jobs"}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="text-[10px] border-amber-500/40 text-amber-600 shrink-0"
                        title="Not currently verified, public, and active — will be skipped on the public page"
                      >
                        Unavailable
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={idx === 0}
                      onClick={() => handleMoveCompany(idx, -1)}
                      className="h-7 w-7 cursor-pointer"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={idx === config.featuredCompanyIds.length - 1}
                      onClick={() => handleMoveCompany(idx, 1)}
                      className="h-7 w-7 cursor-pointer"
                      title="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => handleToggleCompany(companyId)}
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
            {config.selectionMode === "curated"
              ? "No employers selected yet — pick at least one verified employer below."
              : config.selectionMode === "pinned_first"
                ? "No employers pinned yet — pick employers below to feature them first."
                : "No specific employers picked yet — showing all eligible verified employers automatically."}
          </div>
        )}

        {/* Searchable Available Verified Companies */}
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search verified employers by name, industry, or code..."
              className="pl-8 rounded-xl text-xs bg-background"
            />
          </div>

          <div className="max-h-52 overflow-y-auto rounded-xl border border-border bg-background divide-y divide-border/60">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading verified employers...
              </div>
            ) : filteredCompanies.length === 0 ? (
              <div className="py-6 text-center text-xs text-muted-foreground">
                No matching verified, public, active employers found.
              </div>
            ) : (
              filteredCompanies.map((company) => {
                const isSelected = selectedIdsSet.has(company.companyId);
                return (
                  <div
                    key={company.companyId}
                    className="flex items-center justify-between gap-3 px-3 py-2 text-xs hover:bg-muted/40 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-foreground truncate">
                          {company.companyName}
                        </span>
                        <ShieldCheck
                          className="w-3.5 h-3.5 text-blue-500 shrink-0"
                          aria-label="Verified Employer"
                        />
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                        <span className="truncate">
                          {company.industryName || "General Business"}
                        </span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <Briefcase className="w-3 h-3" />
                          {company.activeJobs} active
                        </span>
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isSelected ? "secondary" : "outline"}
                      onClick={() => handleToggleCompany(company.companyId)}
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
    </div>
  );
}
