// src/modules/client/applicants/components/BestMatchesTab.tsx
"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Image from "next/image";
import { JobPosting } from "../../jobs/types";
import { Applicant } from "../types";
import { calculateMatch, MatchResult } from "../utils/matchEngine";
import { processBestMatchAI } from "../services/bestMatchAIService";
import { toast } from "sonner";
import {
  getBestMatchCache,
  setBestMatchCache,
  CandidateMatch,
} from "../hooks/useBestMatchCache";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CalendarPlus,
  Eye,
  MapPin,
  Briefcase,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  BrainCircuit,
  Loader2,
  Info,
  ArrowLeft,
  SlidersHorizontal,
  AlertTriangle,
  Users,
} from "lucide-react";

interface BestMatchesTabProps {
  job: JobPosting;
  applicants: Applicant[];
  loading: boolean;
  onViewDetails: (applicant: Applicant) => void;
  onScheduleInterview: (applicant: Applicant) => void;
  onBackToAllApplicants?: () => void;
}

const TERMINAL_STAGE_SET = new Set(["HIRED", "REJECTED", "WITHDRAWN"]);

export function isTerminalApplicant(applicant: Applicant): boolean {
  const stageType = String(applicant.stage_type ?? "").toUpperCase();
  const status = String(applicant.application_status ?? "").toUpperCase();
  return TERMINAL_STAGE_SET.has(stageType) || TERMINAL_STAGE_SET.has(status);
}

function formatExperienceLevelLabel(level?: string | null): string {
  switch (String(level || "ENTRY").toUpperCase()) {
    case "MID":
      return "Mid-Level (2+ yrs)";
    case "SENIOR":
      return "Senior (5+ yrs)";
    case "MANAGER":
      return "Manager (8+ yrs)";
    case "EXECUTIVE":
      return "Executive (10+ yrs)";
    default:
      return "Entry Level";
  }
}

function formatStageLabel(applicant: Applicant): string {
  if (applicant.stage_name && applicant.stage_name.trim()) {
    return applicant.stage_name.trim();
  }
  return String(applicant.application_status || "Applied")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function stageBadgeTone(applicant: Applicant): string {
  const key = String(applicant.stage_type || applicant.application_status || "").toUpperCase();
  if (key === "HIRED") {
    return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20";
  }
  if (key === "REJECTED") {
    return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20";
  }
  if (key === "WITHDRAWN") {
    return "bg-muted text-muted-foreground border-border";
  }
  if (key === "INTERVIEW" || key === "INTERVIEWING") {
    return "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20";
  }
  if (key === "OFFER") {
    return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20";
  }
  return "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20";
}

function scoreBarTone(score: number): string {
  if (score >= 80) return "bg-emerald-500";
  if (score >= 55) return "bg-amber-500";
  return "bg-rose-500";
}

export default function BestMatchesTab({
  job,
  applicants,
  loading,
  onViewDetails,
  onScheduleInterview,
  onBackToAllApplicants,
}: BestMatchesTabProps) {
  const [processing, setProcessing] = useState<boolean>(false);
  const [progressStep, setProgressStep] = useState<string>("Finding Candidates...");
  const [candidateMatches, setCandidateMatches] = useState<CandidateMatch[]>([]);
  const [selectedApplicationId, setSelectedApplicationId] = useState<number | null>(null);
  const [includeTerminal, setIncludeTerminal] = useState<boolean>(false);

  const runCounterRef = useRef<number>(0);

  // Strictly scope to the selected job so stale rows from another job never leak in.
  const jobApplicants = useMemo(
    () => applicants.filter((a) => Number(a.job_id) === Number(job.job_id)),
    [applicants, job.job_id]
  );

  const activeJobApplicants = useMemo(
    () => jobApplicants.filter((a) => !isTerminalApplicant(a)),
    [jobApplicants]
  );

  const excludedTerminalCount = jobApplicants.length - activeJobApplicants.length;

  const evaluatedPool = useMemo(
    () => (includeTerminal ? jobApplicants : activeJobApplicants),
    [includeTerminal, jobApplicants, activeJobApplicants]
  );

  const poolKey = useMemo(() => {
    const ids = evaluatedPool
      .map((a) => Number(a.application_id))
      .sort((a, b) => a - b)
      .join(",");
    return `${includeTerminal ? "all" : "active"}:${ids}`;
  }, [evaluatedPool, includeTerminal]);

  // Pair each match with its live applicant record BEFORE counting or rendering
  // so the count badge and list can never disagree or render a blank page.
  const visibleRows = useMemo(() => {
    const byId = new Map<number, Applicant>();
    for (const a of evaluatedPool) {
      byId.set(Number(a.application_id), a);
    }
    const rows: Array<{ match: CandidateMatch; applicant: Applicant; ruleMatch: MatchResult }> = [];
    for (const cMatch of candidateMatches) {
      const applicant = byId.get(Number(cMatch.applicationId));
      if (!applicant) continue;
      const ruleMatch = calculateMatch(job, applicant);
      rows.push({ match: cMatch, applicant, ruleMatch });
    }
    return rows;
  }, [candidateMatches, evaluatedPool, job]);

  const selectedRow = useMemo(() => {
    if (visibleRows.length === 0) return null;
    if (selectedApplicationId !== null) {
      const found = visibleRows.find(
        (r) => Number(r.applicant.application_id) === Number(selectedApplicationId)
      );
      if (found) return found;
    }
    return visibleRows[0];
  }, [visibleRows, selectedApplicationId]);

  const selectedMatch = selectedRow?.match ?? null;
  const selectedApplicant = selectedRow?.applicant ?? null;
  const selectedRuleMatch = selectedRow?.ruleMatch ?? null;

  const isSelectedInterviewEligible =
    selectedApplicant?.stage_type === "INTERVIEW" ||
    (!selectedApplicant?.stage_type &&
      (selectedApplicant?.application_status === "INTERVIEWING" ||
        selectedApplicant?.application_status === "SHORTLISTED"));

  useEffect(() => {
    const runId = ++runCounterRef.current;
    const controller = new AbortController();

    if (loading || !job || evaluatedPool.length === 0) {
      queueMicrotask(() => {
        if (runCounterRef.current !== runId) return;
        setCandidateMatches([]);
        setSelectedApplicationId(null);
        setProcessing(false);
      });
      return () => {
        controller.abort();
      };
    }

    // 1. Check Session Storage Cache scoped by job + exact candidate pool
    const cached = getBestMatchCache(
      job.job_id,
      evaluatedPool.length,
      job.updated_at,
      poolKey
    );
    if (cached && cached.candidates.length > 0) {
      const poolIds = new Set(evaluatedPool.map((a) => Number(a.application_id)));
      const hasValidApplicants = cached.candidates.every((c) =>
        poolIds.has(Number(c.applicationId))
      );

      if (hasValidApplicants) {
        queueMicrotask(() => {
          if (runCounterRef.current !== runId) return;
          setCandidateMatches(cached.candidates);
          setSelectedApplicationId(cached.candidates[0]?.applicationId ?? null);
          setProcessing(false);
        });
        return () => {
          controller.abort();
        };
      }
    }

    // 2. Run fresh evaluation with AbortController so job switches cancel stale calls
    const runAnalysis = async () => {
      setCandidateMatches([]);
      setSelectedApplicationId(null);
      setProcessing(true);

      try {
        const {
          candidateMatches: results,
          aiUnavailable,
        } = await processBestMatchAI(
          job,
          evaluatedPool,
          (step) => {
            if (runCounterRef.current === runId) setProgressStep(step);
          },
          controller.signal
        );

        if (controller.signal.aborted || runCounterRef.current !== runId) return;

        setCandidateMatches(results);
        setSelectedApplicationId(results[0]?.applicationId ?? null);

        if (aiUnavailable) {
          toast.warning(
            "AI evaluation is temporarily unavailable. Showing rule-based match scores."
          );
        } else if (results.length > 0) {
          setBestMatchCache(
            job.job_id,
            evaluatedPool.length,
            job.updated_at || new Date().toISOString(),
            results,
            "gemini-2.5-pro",
            poolKey
          );
        }
      } catch (err) {
        if (controller.signal.aborted || runCounterRef.current !== runId) return;
        console.error("[BestMatchesTab] Analysis error:", err);
      } finally {
        if (!controller.signal.aborted && runCounterRef.current === runId) {
          setProcessing(false);
        }
      }
    };

    void runAnalysis();

    return () => {
      controller.abort();
    };
  }, [job, evaluatedPool, loading, poolKey]);

  const requiredSkillsCount = job.skills?.length ?? 0;

  if (loading || processing) {
    const steps = ["Finding Candidates...", "Ranking Skills...", "Analyzing with Gemini..."];
    const currentStepIdx = steps.indexOf(progressStep);
    const progressPercent = Math.max(30, ((currentStepIdx + 1) / steps.length) * 100);

    return (
      <div className="flex flex-col items-center justify-center py-16 px-4 bg-card/80 backdrop-blur-md rounded-2xl border border-border/80 shadow-sm max-w-md mx-auto">
        <div className="p-3 bg-primary/10 rounded-xl mb-4 text-primary">
          <BrainCircuit className="h-7 w-7 animate-pulse" />
        </div>
        <h3 className="font-bold text-foreground text-base mb-1">{progressStep}</h3>
        <p className="text-sm text-muted-foreground mb-6 text-center md:text-xs">
          Evaluating {evaluatedPool.length}{" "}
          {evaluatedPool.length === 1 ? "candidate" : "candidates"} against{" "}
          <span className="font-semibold text-foreground">{job.job_title}</span>.
        </p>

        <div className="w-full bg-muted h-2 rounded-full overflow-hidden mb-3">
          <div
            className="bg-primary h-full rounded-full transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground md:text-[11px]">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          This usually takes 2–4 seconds
        </div>
      </div>
    );
  }

  // Clear, actionable empty states (never a blank white screen)
  if (visibleRows.length === 0) {
    const onlyTerminalExists =
      jobApplicants.length > 0 && activeJobApplicants.length === 0 && !includeTerminal;

    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 text-center bg-card/70 rounded-2xl border border-border/80 space-y-3">
        <div className="h-12 w-12 rounded-2xl bg-muted flex items-center justify-center text-muted-foreground">
          <Users className="h-6 w-6" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="font-semibold text-foreground text-base">
            {onlyTerminalExists
              ? `No active candidates in pipeline for ${job.job_title}`
              : `No candidates to rank for ${job.job_title}`}
          </h3>
          <p className="text-sm text-muted-foreground md:text-xs">
            {onlyTerminalExists
              ? `All ${excludedTerminalCount} ${
                  excludedTerminalCount === 1 ? "applicant is" : "applicants are"
                } already in closed stages (Hired, Rejected, or Withdrawn). You can include closed candidates to review their match breakdown.`
              : "Matches will appear here automatically as soon as candidates apply to this job posting."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
          {onlyTerminalExists && (
            <Button
              size="sm"
              onClick={() => setIncludeTerminal(true)}
              className="rounded-xl text-xs font-semibold"
            >
              Include {excludedTerminalCount} Closed{" "}
              {excludedTerminalCount === 1 ? "Candidate" : "Candidates"}
            </Button>
          )}
          {onBackToAllApplicants && (
            <Button
              size="sm"
              variant="outline"
              onClick={onBackToAllApplicants}
              className="rounded-xl text-xs font-semibold gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to All Applicants
            </Button>
          )}
        </div>
      </div>
    );
  }

  const getScoreColor = (score: number) => {
    if (score >= 85) return "text-indigo-600 dark:text-indigo-400";
    if (score >= 70) return "text-emerald-600 dark:text-emerald-400";
    return "text-amber-600 dark:text-amber-400";
  };

  const getScoreBg = (score: number) => {
    if (score >= 85)
      return "bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/40";
    if (score >= 70)
      return "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/40";
    return "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/40";
  };

  const initials = (name?: string) => {
    if (!name || typeof name !== "string") return "AP";
    const parts = name.trim().split(/\s+/);
    if (parts.length === 0 || !parts[0]) return "AP";
    return parts
      .map((p) => p[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const breakdownRows =
    selectedRuleMatch && selectedApplicant
      ? [
          {
            label: "Required Skills",
            weight: selectedRuleMatch.hasScreeningQuestions ? "40%" : "44%",
            score: selectedRuleMatch.breakdown.skills,
            detail:
              selectedRuleMatch.requiredSkillsCount > 0
                ? `${selectedRuleMatch.matchingSkills.length} of ${selectedRuleMatch.requiredSkillsCount} required matched` +
                  (selectedRuleMatch.relatedSkills.length > 0
                    ? ` (+${selectedRuleMatch.relatedSkills.length} related)`
                    : "")
                : `${selectedApplicant.skills.length} general skill${
                    selectedApplicant.skills.length === 1 ? "" : "s"
                  } on profile`,
          },
          {
            label: "Experience",
            weight: selectedRuleMatch.hasScreeningQuestions ? "25%" : "28%",
            score: selectedRuleMatch.breakdown.experience,
            detail:
              selectedRuleMatch.requiredExperienceYears > 0
                ? `${selectedApplicant.experience_years ?? 0} yrs vs ${selectedRuleMatch.requiredExperienceYears}+ yrs target`
                : `${selectedApplicant.experience_years ?? 0} yrs total (Entry target)`,
          },
          {
            label: "Location",
            weight: selectedRuleMatch.hasScreeningQuestions ? "15%" : "17%",
            score: selectedRuleMatch.breakdown.location,
            detail:
              job.work_arrangement?.toLowerCase() === "remote" ||
              job.job_location?.toLowerCase() === "remote"
                ? "Remote role (any location fits)"
                : selectedApplicant.location
                ? selectedApplicant.location
                : "Candidate location not listed",
          },
          {
            label: "Education",
            weight: selectedRuleMatch.hasScreeningQuestions ? "10%" : "11%",
            score: selectedRuleMatch.breakdown.education,
            detail:
              selectedApplicant.education_course ||
              selectedApplicant.education_school ||
              ((selectedApplicant.education_count ?? 0) > 0
                ? "Education on profile"
                : "No education listed"),
          },
          ...(selectedRuleMatch.hasScreeningQuestions
            ? [
                {
                  label: "Screening Questions",
                  weight: "10%",
                  score: selectedRuleMatch.breakdown.screening,
                  detail: `${selectedApplicant.screening_answers_count ?? 0} of ${
                    job.screening_questions?.length ?? 0
                  } answered`,
                },
              ]
            : []),
        ]
      : [];

  return (
    <div className="space-y-4">
      {/* ── Job Scoring Criteria Context Bar ─────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card/80 px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            Scoring Criteria:
          </span>
          <span>
            Level:{" "}
            <strong className="text-foreground">
              {formatExperienceLevelLabel(job.experience_level)}
            </strong>
          </span>
          <span className="hidden sm:inline h-3 w-px bg-border" />
          <span>
            Skills:{" "}
            <strong className="text-foreground">
              {requiredSkillsCount > 0 ? `${requiredSkillsCount} required` : "Open / general"}
            </strong>
          </span>
          {job.job_location && (
            <>
              <span className="hidden sm:inline h-3 w-px bg-border" />
              <span>
                Location: <strong className="text-foreground">{job.job_location}</strong>
              </span>
            </>
          )}
        </div>

        {excludedTerminalCount > 0 && (
          <button
            type="button"
            onClick={() => setIncludeTerminal((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/60 px-3 py-1 text-xs font-medium text-foreground transition hover:bg-muted cursor-pointer"
            title="Closed stages include Hired, Rejected, and Withdrawn candidates"
          >
            {includeTerminal ? (
              <>
                Showing all stages ({jobApplicants.length}) ·{" "}
                <span className="text-primary font-semibold">Active only</span>
              </>
            ) : (
              <>
                {excludedTerminalCount} closed excluded ·{" "}
                <span className="text-primary font-semibold">Show all</span>
              </>
            )}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ── Left Column: Candidate List (Grid Span 7) ────── */}
        <div className="lg:col-span-7 space-y-3">
          <div className="p-2.5 bg-muted/40 border border-border/80 rounded-xl flex flex-wrap items-center justify-between gap-2 px-3.5">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider md:text-[11px]">
              Best Match Recommendations
            </span>
            <span className="text-xs text-muted-foreground font-semibold">
              {visibleRows.length} {visibleRows.length === 1 ? "candidate" : "candidates"} ranked
              {!includeTerminal && excludedTerminalCount > 0 ? " (active pipeline)" : ""}
            </span>
          </div>

          <div className="space-y-3">
            {visibleRows.map(({ match: cMatch, applicant: applicantObj, ruleMatch }, index) => {
              const isSelected =
                selectedApplicant !== null &&
                Number(selectedApplicant.application_id) === Number(applicantObj.application_id);
              const profileImage = applicantObj.applicant_profile_image_url;
              const matchedCount = ruleMatch.matchingSkills.length;
              const reqCount = ruleMatch.requiredSkillsCount;

              return (
                <Card
                  key={cMatch.applicationId}
                  onClick={() => setSelectedApplicationId(applicantObj.application_id)}
                  className={`
                    cursor-pointer transition-all duration-200 border relative overflow-hidden group
                    ${
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20 shadow-md ring-1 ring-indigo-500/30"
                        : "border-border/80 bg-card hover:shadow-md hover:border-border"
                    }
                  `}
                >
                  <div
                    className={`
                      absolute left-0 top-0 bottom-0 w-1 transition-all duration-300
                      ${
                        cMatch.finalScore >= 85
                          ? "bg-indigo-500"
                          : cMatch.finalScore >= 70
                          ? "bg-emerald-500"
                          : "bg-amber-500"
                      }
                    `}
                  />

                  <CardContent className="p-4 pl-5">
                    <div className="flex items-start gap-4">
                      {/* Rank + Avatar */}
                      <div className="relative shrink-0">
                        <div className="h-11 w-11 overflow-hidden rounded-full bg-muted border border-border/60 flex items-center justify-center">
                          {profileImage ? (
                            <Image
                              src={`/api/client/assets/${profileImage}`}
                              alt={applicantObj.applicant_name}
                              width={44}
                              height={44}
                              unoptimized
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="font-bold text-xs text-muted-foreground">
                              {initials(applicantObj.applicant_name)}
                            </span>
                          )}
                        </div>
                        <span className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-background bg-foreground px-1 text-[10px] font-bold text-background">
                          #{index + 1}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <h4 className="font-bold text-sm text-foreground group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">
                              {applicantObj.applicant_name}
                            </h4>
                            <Badge
                              variant="outline"
                              className={`text-[10px] font-semibold px-2 py-0 ${stageBadgeTone(
                                applicantObj
                              )}`}
                            >
                              {formatStageLabel(applicantObj)}
                            </Badge>
                          </div>

                          <div
                            className={`px-2.5 py-0.5 rounded-full border text-xs font-extrabold flex items-center gap-1 shrink-0 ${getScoreBg(
                              cMatch.finalScore
                            )} ${getScoreColor(cMatch.finalScore)}`}
                          >
                            {cMatch.finalScore}% Match
                          </div>
                        </div>

                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2 leading-snug md:text-xs wrap-anywhere">
                          {cMatch.explanation}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground">
                          {reqCount > 0 ? (
                            <span
                              className={`font-semibold ${
                                matchedCount === 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : matchedCount === reqCount
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : "text-amber-600 dark:text-amber-400"
                              }`}
                            >
                              {matchedCount}/{reqCount} required skills
                            </span>
                          ) : (
                            <span>
                              {applicantObj.skills.length}{" "}
                              {applicantObj.skills.length === 1 ? "skill" : "skills"} listed
                            </span>
                          )}

                          <span className="hidden sm:block h-3 w-px bg-border" />
                          <span className="flex items-center gap-1 font-medium">
                            <Briefcase className="h-3.5 w-3.5 text-muted-foreground/70" />
                            {applicantObj.experience_years} yrs exp
                          </span>

                          {applicantObj.location && (
                            <>
                              <span className="hidden sm:block h-3 w-px bg-border" />
                              <span className="flex items-center gap-1 truncate max-w-[200px]">
                                <MapPin className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                                <span className="truncate">{applicantObj.location}</span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center shrink-0">
                        <ChevronRight
                          className={`h-5 w-5 transition-transform duration-200 ${
                            isSelected
                              ? "text-indigo-500 translate-x-0.5"
                              : "text-muted-foreground/40"
                          }`}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        {/* ── Right Column: Selected Candidate Detailed Insights (Grid Span 5) ────── */}
        <div className="lg:col-span-5 lg:sticky lg:top-4">
          {selectedMatch && selectedApplicant && selectedRuleMatch && (
            <Card className="border border-border/80 bg-card shadow-lg overflow-hidden flex flex-col">
              <div
                className={`h-1.5 w-full shrink-0 ${
                  selectedMatch.finalScore >= 85
                    ? "bg-indigo-600"
                    : selectedMatch.finalScore >= 70
                    ? "bg-emerald-600"
                    : "bg-amber-500"
                }`}
              />

              <CardHeader className="pb-3 border-b border-border/50 shrink-0 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge
                      variant="outline"
                      className="text-xs font-bold uppercase tracking-wider border-border md:text-[10px]"
                    >
                      {selectedRuleMatch.badge.label}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={`text-[10px] font-semibold ${stageBadgeTone(selectedApplicant)}`}
                    >
                      {formatStageLabel(selectedApplicant)}
                    </Badge>
                  </div>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className={`px-2.5 py-0.5 text-xs font-extrabold rounded-full border inline-flex items-center gap-1 cursor-help ${getScoreBg(
                          selectedMatch.finalScore
                        )} ${getScoreColor(selectedMatch.finalScore)}`}
                      >
                        {selectedMatch.finalScore}% Overall Score
                        <Info className="h-3 w-3 opacity-75" />
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="left" className="max-w-xs text-xs">
                      Weighted score combining Required Skills, Experience, Location, Education
                      {selectedRuleMatch.hasScreeningQuestions ? ", and Screening Answers" : ""}.
                      See the Score Breakdown below for exact numbers.
                    </TooltipContent>
                  </Tooltip>
                </div>

                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 overflow-hidden rounded-full bg-muted border border-border/60 flex items-center justify-center shrink-0">
                    {selectedApplicant.applicant_profile_image_url ? (
                      <Image
                        src={`/api/client/assets/${selectedApplicant.applicant_profile_image_url}`}
                        alt={selectedApplicant.applicant_name}
                        width={44}
                        height={44}
                        unoptimized
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="font-bold text-xs text-muted-foreground">
                        {initials(selectedApplicant.applicant_name)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base font-bold text-foreground truncate">
                      {selectedApplicant.applicant_name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground truncate md:text-xs">
                      {selectedApplicant.applicant_email}
                    </p>
                  </div>
                </div>

                {/* Clear explanation callout whenever 0 required skills match */}
                {selectedRuleMatch.isZeroSkillMatch && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <span>
                      <strong>
                        0 of {selectedRuleMatch.requiredSkillsCount} required skills matched.
                      </strong>{" "}
                      This {selectedMatch.finalScore}% score comes from experience, location, and
                      education fit — not the role&apos;s technical stack.
                    </span>
                  </div>
                )}
              </CardHeader>

              <CardContent className="flex-1 flex flex-col justify-between pt-4 text-sm space-y-4 md:text-xs">
                <div className="space-y-4">
                  {/* Why this score? Transparent Weighted Breakdown */}
                  <div className="rounded-xl border border-border/70 bg-muted/30 p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-foreground uppercase tracking-wider md:text-[10px]">
                        Why {selectedMatch.finalScore}%? Score Breakdown
                      </span>
                      <span className="text-[10px] text-muted-foreground">Weighted factors</span>
                    </div>

                    <div className="space-y-2">
                      {breakdownRows.map((row) => (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-medium text-foreground">
                              {row.label}{" "}
                              <span className="text-muted-foreground font-normal">
                                ({row.weight})
                              </span>
                            </span>
                            <span className="font-bold text-foreground shrink-0">
                              {row.score}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${scoreBarTone(
                                row.score
                              )}`}
                              style={{ width: `${Math.max(4, Math.min(100, row.score))}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">{row.detail}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Recruiter Recommendation Summary */}
                  <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/30 rounded-xl space-y-1">
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-400 uppercase tracking-wider md:text-[10px]">
                      {selectedMatch.aiUnavailable
                        ? "Rule-Based Evaluation (AI Unavailable)"
                        : "Recruiter AI Evaluation"}
                    </span>
                    <p className="text-sm text-foreground/90 leading-relaxed font-medium md:text-xs wrap-anywhere">
                      {selectedMatch.explanation}
                    </p>
                  </div>

                  {/* Strengths */}
                  {selectedMatch.strengths && selectedMatch.strengths.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block md:text-[10px]">
                        Key Strengths
                      </span>
                      <div className="space-y-1.5">
                        {selectedMatch.strengths.map((str, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-foreground/90">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                            <span className="text-sm leading-snug md:text-xs">{str}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Weaknesses / Gaps */}
                  {selectedMatch.weaknesses && selectedMatch.weaknesses.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider block md:text-[10px]">
                        Development Areas / Gaps
                      </span>
                      <div className="space-y-1.5">
                        {selectedMatch.weaknesses.map((weak, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-foreground/90">
                            <AlertCircle className="h-3.5 w-3.5 text-amber-500 shrink-0 mt-0.5" />
                            <span className="text-sm leading-snug md:text-xs">{weak}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Required vs Candidate Skills (with explicit labels, never cryptic dots) */}
                  <div className="space-y-3 pt-2 border-t border-border/50">
                    {selectedRuleMatch.requiredSkillsCount > 0 && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider md:text-[10px]">
                            Job Required Skills ({selectedRuleMatch.matchingSkills.length} of{" "}
                            {selectedRuleMatch.requiredSkillsCount} matched)
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            ✓ Matched · ✕ Missing
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedRuleMatch.matchingSkills.map((skill) => (
                            <Badge
                              key={`matched-${skill}`}
                              variant="secondary"
                              className="bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs py-0.5 px-2 rounded-md md:text-[10px]"
                            >
                              ✓ {skill}
                            </Badge>
                          ))}
                          {selectedRuleMatch.missingSkills.map((skill) => (
                            <Badge
                              key={`missing-${skill}`}
                              variant="outline"
                              className="bg-rose-500/10 border-rose-500/20 text-rose-700 dark:text-rose-400 text-xs py-0.5 px-2 rounded-md md:text-[10px]"
                            >
                              ✕ {skill}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Candidate's own profile skills so recruiters see what they actually know */}
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block md:text-[10px]">
                        Candidate&apos;s Listed Skills ({selectedApplicant.skills.length})
                      </span>
                      {selectedApplicant.skills.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedApplicant.skills.slice(0, 12).map((skill) => (
                            <Badge
                              key={`cand-${skill}`}
                              variant="secondary"
                              className="text-xs py-0.5 px-2 rounded-md md:text-[10px]"
                            >
                              {skill}
                            </Badge>
                          ))}
                          {selectedApplicant.skills.length > 12 && (
                            <Badge
                              variant="outline"
                              className="text-xs py-0.5 px-2 rounded-md md:text-[10px]"
                            >
                              +{selectedApplicant.skills.length - 12} more
                            </Badge>
                          )}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground italic">
                          No skills listed on this candidate&apos;s profile.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-col sm:flex-row gap-2.5 py-4 mt-auto border-t border-border/50">
                  <Button
                    onClick={() => onViewDetails(selectedApplicant)}
                    variant="outline"
                    size="sm"
                    className="w-full sm:flex-1 h-9 max-md:min-h-10 rounded-lg font-semibold text-sm gap-1.5 md:text-xs"
                  >
                    <Eye className="h-4 w-4 shrink-0" />
                    View Profile
                  </Button>

                  {isSelectedInterviewEligible && (
                    <Button
                      onClick={() => onScheduleInterview(selectedApplicant)}
                      size="sm"
                      className="w-full sm:flex-1 h-9 max-md:min-h-10 rounded-lg gap-1.5 font-semibold text-sm bg-emerald-600 hover:bg-emerald-700 text-white md:text-xs"
                    >
                      <CalendarPlus className="h-4 w-4 shrink-0" />
                      Schedule Interview
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
