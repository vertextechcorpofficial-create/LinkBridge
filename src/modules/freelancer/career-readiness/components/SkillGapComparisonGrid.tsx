"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { DeterministicScanResult, EvaluatedSkillItem } from "../types/career-readiness.types";

interface SkillGapComparisonGridProps {
  scan: DeterministicScanResult;
  addingSkillName: string | null;
  addedSkills: Record<string, boolean>;
  onAddSkill: (skill: EvaluatedSkillItem) => void;
}

const MATCH_TIER_LABEL: Record<EvaluatedSkillItem["match_tier"], string> = {
  EXACT: "Exact",
  ALIAS: "Alias",
  RELATION: "Related",
  HIERARCHY: "Domain",
  CATEGORY: "Category",
  RESUME_MENTION: "Resume",
  NONE: "Missing",
};

export function SkillGapComparisonGrid({
  scan,
  addingSkillName,
  addedSkills,
  onAddSkill,
}: SkillGapComparisonGridProps) {
  const [confirmingSkill, setConfirmingSkill] = useState<string | null>(null);

  const matchedAll = [...scan.matchedRequiredSkills, ...scan.matchedPreferredSkills];
  const missingAll = [...scan.missingRequiredSkills, ...scan.missingPreferredSkills];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Left: Matched Competencies */}
      <Card className="border-border/70 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            Matched Competencies ({matchedAll.length})
          </CardTitle>
          <CardDescription>
            Skills and keywords evidenced across your profile, work experience, and primary resume.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {matchedAll.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              No target skills matched yet. Review the gaps panel to add missing skills or update your resume.
            </div>
          ) : (
            <div className="space-y-2.5">
              {matchedAll.map((item) => (
                <div
                  key={`${item.skill_name}-${item.is_required ? "req" : "pref"}`}
                  className="rounded-lg border bg-background/60 p-3 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">
                        {item.skill_name}
                      </span>
                      <Badge
                        variant={item.is_required ? "default" : "secondary"}
                        className="text-[10px] px-1.5 py-0"
                      >
                        {item.is_required ? "Required" : "Preferred"}
                      </Badge>
                    </div>
                    <Badge variant="outline" className="text-[10px] text-emerald-600 dark:text-emerald-400 border-emerald-500/40">
                      {MATCH_TIER_LABEL[item.match_tier]} ({Math.round(item.score * 100)}%)
                    </Badge>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span>Evidence:</span>
                    {item.sources.length > 0 ? (
                      item.sources.map((src) => (
                        <Badge key={src} variant="secondary" className="text-[10px] px-1.5 py-0">
                          {src === "PROFILE"
                            ? "Profile"
                            : src === "EXPERIENCE"
                              ? "Experience"
                              : "Primary Resume"}
                        </Badge>
                      ))
                    ) : (
                      <span>{item.matched_via || "Matched"}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {scan.matchedKeywords.length > 0 && (
            <div className="pt-2 border-t border-border/60 space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">
                Matched Resume &amp; Role Keywords ({scan.matchedKeywords.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {scan.matchedKeywords.map((kw) => (
                  <Badge key={kw} variant="secondary" className="text-[11px] font-normal">
                    {kw}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Right: Skill & Keyword Gaps */}
      <Card className="border-border/70 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-semibold flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-amber-500" />
            Skill &amp; Keyword Gaps ({missingAll.length})
          </CardTitle>
          <CardDescription>
            Confirm skills you genuinely possess to add them to your profile, or explore matching jobs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {missingAll.length === 0 ? (
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0" />
              All mapped target skills are covered in your profile or primary resume!
            </div>
          ) : (
            <div className="space-y-2.5">
              {missingAll.map((item) => {
                const isAdding = addingSkillName === item.skill_name;
                const isAdded = Boolean(addedSkills[item.skill_name.toLowerCase()]);
                const isConfirming = confirmingSkill === item.skill_name;

                return (
                  <div
                    key={`${item.skill_name}-${item.is_required ? "req" : "pref"}`}
                    className={cn(
                      "rounded-lg border p-3 space-y-2",
                      item.is_required
                        ? "border-amber-500/30 bg-amber-500/5"
                        : "bg-background/60"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-foreground">
                          {item.skill_name}
                        </span>
                        <Badge
                          variant={item.is_required ? "destructive" : "secondary"}
                          className="text-[10px] px-1.5 py-0"
                        >
                          {item.is_required ? "Required Gap" : "Preferred Gap"}
                        </Badge>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          asChild
                        >
                          <Link
                            href={`/find-jobs?q=${encodeURIComponent(item.skill_name)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Search className="h-3 w-3 mr-1" />
                            Jobs
                            <ArrowUpRight className="h-3 w-3 ml-0.5" />
                          </Link>
                        </Button>

                        {isAdded ? (
                          <Badge variant="secondary" className="gap-1 text-xs text-emerald-600">
                            <Check className="h-3 w-3" />
                            Added
                          </Badge>
                        ) : isConfirming ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 px-2.5 text-xs"
                              disabled={isAdding}
                              onClick={() => {
                                setConfirmingSkill(null);
                                onAddSkill(item);
                              }}
                            >
                              {isAdding ? (
                                <Loader2 className="h-3 w-3 animate-spin mr-1" />
                              ) : (
                                <Check className="h-3 w-3 mr-1" />
                              )}
                              Confirm
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              disabled={isAdding}
                              onClick={() => setConfirmingSkill(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2.5 text-xs gap-1"
                            disabled={Boolean(addingSkillName)}
                            onClick={() => setConfirmingSkill(item.skill_name)}
                          >
                            {isAdding ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Plus className="h-3 w-3" />
                            )}
                            Add to Profile
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {scan.missingResumeKeywords.length > 0 && (
            <div className="pt-2 border-t border-border/60 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted-foreground">
                  Missing Resume &amp; Profile Keywords ({scan.missingResumeKeywords.length})
                </p>
                <Link
                  href="/linkbridge/freelancer/profile"
                  className="text-xs text-primary hover:underline inline-flex items-center gap-0.5"
                >
                  Edit Profile
                  <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {scan.missingResumeKeywords.map((kw) => (
                  <Badge
                    key={kw}
                    variant="outline"
                    className="text-[11px] font-normal border-amber-500/40 text-amber-700 dark:text-amber-300"
                  >
                    {kw}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
