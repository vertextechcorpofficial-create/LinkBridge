"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import type {
  CanonicalRoleTarget,
  CareerReadinessInsights,
  DeterministicScanResult,
  EvaluatedSkillItem,
  InsightsResponse,
  JobTarget,
  PracticeEvaluation,
  PrimaryResumeSummary,
  ReadinessPipelineStatus,
  ScreeningQuestion,
  TargetType,
  TargetsResponse,
} from "../types/career-readiness.types";

interface UseCareerReadinessOptions {
  enabled?: boolean;
  onProfileMutated?: () => void;
}

export function useCareerReadiness(options: UseCareerReadinessOptions = {}) {
  const { enabled = true, onProfileMutated } = options;

  const [targetsLoading, setTargetsLoading] = useState(true);
  const [targetsError, setTargetsError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [lockReason, setLockReason] = useState<string | null>(null);
  const [hasAnyResume, setHasAnyResume] = useState(false);
  const [primaryResume, setPrimaryResume] = useState<PrimaryResumeSummary | null>(null);
  const [roles, setRoles] = useState<CanonicalRoleTarget[]>([]);
  const [savedJobs, setSavedJobs] = useState<JobTarget[]>([]);
  const [activeJobs, setActiveJobs] = useState<JobTarget[]>([]);
  const [quotaRemainingToday, setQuotaRemainingToday] = useState<number>(20);

  const [targetType, setTargetType] = useState<TargetType>("ROLE");
  const [selectedTargetId, setSelectedTargetId] = useState<string>("");

  const [status, setStatus] = useState<ReadinessPipelineStatus>("IDLE");
  const [scanResult, setScanResult] = useState<DeterministicScanResult | null>(null);
  const [insights, setInsights] = useState<CareerReadinessInsights | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const [addingSkillName, setAddingSkillName] = useState<string | null>(null);
  const [addedSkills, setAddedSkills] = useState<Record<string, boolean>>({});

  // Screening Practice state
  const [practiceQuestions, setPracticeQuestions] = useState<ScreeningQuestion[]>([]);
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceFallbackReason, setPracticeFallbackReason] = useState<string | null>(null);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, string>>({});
  const [practiceEvaluations, setPracticeEvaluations] = useState<Record<string, PracticeEvaluation>>({});
  const [evaluatingQuestionId, setEvaluatingQuestionId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);

  const applyTargetsPayload = useCallback((json: Partial<TargetsResponse>) => {
    setLocked(Boolean(json.locked));
    setLockReason(json.lockReason ?? null);
    setHasAnyResume(Boolean(json.hasAnyResume));
    setPrimaryResume(json.primaryResume ?? null);
    setRoles(json.roles ?? []);
    setSavedJobs(json.savedJobs ?? []);
    setActiveJobs(json.activeJobs ?? []);
    if (typeof json.quotaRemainingToday === "number") {
      setQuotaRemainingToday(json.quotaRemainingToday);
    }

    setSelectedTargetId((prev) => {
      if (prev) return prev;
      if ((json.roles ?? []).length > 0) {
        return String(json.roles![0].role_id);
      }
      const firstJob = (json.savedJobs ?? [])[0] ?? (json.activeJobs ?? [])[0];
      if (firstJob) {
        setTargetType("JOB");
        return String(firstJob.job_id);
      }
      return "";
    });
  }, []);

  const loadTargets = useCallback(async () => {
    setTargetsLoading(true);
    setTargetsError(null);
    try {
      const res = await fetch("/api/freelancer/career-readiness/targets", {
        credentials: "include",
        cache: "no-store",
      });
      const json = (await res.json().catch(() => ({}))) as Partial<TargetsResponse> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || `Failed to load Career Readiness targets (${res.status}).`);
      }
      applyTargetsPayload(json);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load targets.";
      setTargetsError(msg);
    } finally {
      setTargetsLoading(false);
    }
  }, [applyTargetsPayload]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/freelancer/career-readiness/targets", {
          credentials: "include",
          cache: "no-store",
        });
        const json = (await res.json().catch(() => ({}))) as Partial<TargetsResponse> & {
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok) {
          throw new Error(json.error || `Failed to load Career Readiness targets (${res.status}).`);
        }
        setTargetsError(null);
        applyTargetsPayload(json);
      } catch (err: unknown) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Failed to load targets.";
        setTargetsError(msg);
      } finally {
        if (!cancelled) {
          setTargetsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, applyTargetsPayload]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleTargetTypeChange = useCallback(
    (nextType: TargetType) => {
      setTargetType(nextType);
      setScanError(null);
      setPracticeQuestions([]);
      setPracticeEvaluations({});
      setPracticeAnswers({});
      setPracticeFallbackReason(null);

      if (nextType === "ROLE") {
        setSelectedTargetId(roles[0] ? String(roles[0].role_id) : "");
      } else {
        const firstJob = savedJobs[0] ?? activeJobs[0];
        setSelectedTargetId(firstJob ? String(firstJob.job_id) : "");
      }
    },
    [roles, savedJobs, activeJobs]
  );

  const handleSelectedTargetIdChange = useCallback((nextId: string) => {
    setSelectedTargetId(nextId);
    setScanError(null);
    setPracticeQuestions([]);
    setPracticeEvaluations({});
    setPracticeAnswers({});
    setPracticeFallbackReason(null);
  }, []);

  const runScan = useCallback(
    async (opts?: { forceRefresh?: boolean; targetTypeOverride?: TargetType; targetIdOverride?: number }) => {
      const activeType = opts?.targetTypeOverride ?? targetType;
      const activeId = opts?.targetIdOverride ?? Number(selectedTargetId);

      if (!Number.isSafeInteger(activeId) || activeId <= 0) {
        toast.error("Please select a target role or job first.");
        return;
      }

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setScanError(null);
      setFallbackReason(null);
      setInsights(null);
      setStatus("ANALYZING_PROFILE");

      try {
        const scanRes = await fetch("/api/freelancer/career-readiness/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          signal: controller.signal,
          body: JSON.stringify({
            targetType: activeType,
            targetId: activeId,
            forceRefresh: Boolean(opts?.forceRefresh),
          }),
        });

        const scanJson = (await scanRes.json().catch(() => ({}))) as {
          scan?: DeterministicScanResult;
          error?: string;
          code?: string;
          hasAnyResume?: boolean;
          quotaRemainingToday?: number;
        };

        if (!scanRes.ok) {
          if (scanJson.code === "RESUME_REQUIRED") {
            setLocked(true);
            setLockReason(scanJson.error || "Primary resume required.");
            setHasAnyResume(Boolean(scanJson.hasAnyResume));
            setStatus("IDLE");
            return;
          }
          throw new Error(scanJson.error || `Scan failed (${scanRes.status}).`);
        }

        if (!scanJson.scan) {
          throw new Error("Empty scan payload returned.");
        }

        setScanResult(scanJson.scan);
        if (typeof scanJson.quotaRemainingToday === "number") {
          setQuotaRemainingToday(scanJson.quotaRemainingToday);
        }
        setStatus("EVALUATING_TAXONOMY");

        // Proceed immediately to monitored AI gap insights
        setStatus("GENERATING_INSIGHTS");
        const insightsRes = await fetch("/api/freelancer/career-readiness/insights", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          signal: controller.signal,
          body: JSON.stringify({
            targetType: activeType,
            targetId: activeId,
            forceRefresh: Boolean(opts?.forceRefresh),
          }),
        });

        const insightsJson = (await insightsRes.json().catch(() => ({}))) as Partial<InsightsResponse> & {
          error?: string;
        };

        if (!insightsRes.ok) {
          setStatus("AI_UNAVAILABLE_FALLBACK");
          setFallbackReason(
            insightsJson.error ||
              "AI explanations are temporarily unavailable. Deterministic readiness score and gaps remain active."
          );
          return;
        }

        if (typeof insightsJson.quotaRemainingToday === "number") {
          setQuotaRemainingToday(insightsJson.quotaRemainingToday);
        }

        if (insightsJson.status === "COMPLETED" && insightsJson.insights) {
          setInsights(insightsJson.insights);
          setFallbackReason(null);
          setStatus("COMPLETED");
        } else {
          setInsights(null);
          setFallbackReason(
            insightsJson.fallbackReason ||
              "AI explanations are temporarily unavailable. Deterministic readiness score and gaps remain active."
          );
          setStatus("AI_UNAVAILABLE_FALLBACK");
        }
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") return;
        const msg = err instanceof Error ? err.message : "Failed to run Career Readiness scan.";
        setScanError(msg);
        setStatus((prev) => (prev === "ANALYZING_PROFILE" ? "IDLE" : "AI_UNAVAILABLE_FALLBACK"));
        toast.error(msg);
      }
    },
    [selectedTargetId, targetType]
  );

  const addMissingSkill = useCallback(
    async (skill: EvaluatedSkillItem) => {
      setAddingSkillName(skill.skill_name);
      try {
        const res = await fetch("/api/freelancer/career-readiness/add-skill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            skillId: skill.skill_id,
            skillName: skill.skill_name,
          }),
        });

        const json = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          alreadyExisted?: boolean;
        };
        if (!res.ok || !json.success) {
          throw new Error(json.error || "Could not add skill to your profile.");
        }

        setAddedSkills((prev) => ({ ...prev, [skill.skill_name.toLowerCase()]: true }));
        toast.success(
          json.alreadyExisted
            ? `${skill.skill_name} is already in your profile.`
            : `Added "${skill.skill_name}" to your Core Skills. Re-scanning readiness...`
        );

        onProfileMutated?.();
        await runScan({ forceRefresh: true });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to add skill.";
        toast.error(msg);
      } finally {
        setAddingSkillName(null);
      }
    },
    [onProfileMutated, runScan]
  );

  const generatePracticeQuestions = useCallback(async () => {
    const activeId = Number(selectedTargetId);
    if (!Number.isSafeInteger(activeId) || activeId <= 0) return;

    setPracticeLoading(true);
    setPracticeFallbackReason(null);
    try {
      const res = await fetch("/api/freelancer/career-readiness/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "generate",
          targetType,
          targetId: activeId,
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        status?: "COMPLETED" | "AI_UNAVAILABLE_FALLBACK";
        questions?: ScreeningQuestion[];
        fallbackReason?: string | null;
        quotaRemainingToday?: number;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(json.error || "Failed to generate screening questions.");
      }

      if (typeof json.quotaRemainingToday === "number") {
        setQuotaRemainingToday(json.quotaRemainingToday);
      }

      setPracticeQuestions(json.questions ?? []);
      setPracticeEvaluations({});
      setPracticeFallbackReason(json.fallbackReason ?? null);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to generate practice questions.";
      toast.error(msg);
    } finally {
      setPracticeLoading(false);
    }
  }, [selectedTargetId, targetType]);

  const setPracticeAnswer = useCallback((questionId: string, value: string) => {
    setPracticeAnswers((prev) => ({ ...prev, [questionId]: value }));
  }, []);

  const evaluatePracticeAnswer = useCallback(
    async (question: ScreeningQuestion) => {
      const activeId = Number(selectedTargetId);
      const answer = (practiceAnswers[question.id] || "").trim();
      if (!Number.isSafeInteger(activeId) || activeId <= 0 || !answer) {
        toast.error("Please enter an answer before evaluating.");
        return;
      }

      setEvaluatingQuestionId(question.id);
      setPracticeFallbackReason(null);
      try {
        const res = await fetch("/api/freelancer/career-readiness/practice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            action: "evaluate",
            targetType,
            targetId: activeId,
            question: question.question,
            focusSkill: question.focusSkill,
            answer,
          }),
        });

        const json = (await res.json().catch(() => ({}))) as {
          status?: "COMPLETED" | "AI_UNAVAILABLE_FALLBACK";
          evaluation?: PracticeEvaluation | null;
          fallbackReason?: string | null;
          quotaRemainingToday?: number;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(json.error || "Failed to evaluate your answer.");
        }

        if (typeof json.quotaRemainingToday === "number") {
          setQuotaRemainingToday(json.quotaRemainingToday);
        }

        if (json.evaluation) {
          setPracticeEvaluations((prev) => ({ ...prev, [question.id]: json.evaluation! }));
        } else if (json.fallbackReason) {
          setPracticeFallbackReason(json.fallbackReason);
          toast.warning(json.fallbackReason);
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Evaluation failed.";
        toast.error(msg);
      } finally {
        setEvaluatingQuestionId(null);
      }
    },
    [practiceAnswers, selectedTargetId, targetType]
  );

  return {
    targetsLoading,
    targetsError,
    locked,
    lockReason,
    hasAnyResume,
    primaryResume,
    roles,
    savedJobs,
    activeJobs,
    quotaRemainingToday,
    targetType,
    selectedTargetId,
    status,
    scanResult,
    insights,
    fallbackReason,
    scanError,
    addingSkillName,
    addedSkills,
    practiceQuestions,
    practiceLoading,
    practiceFallbackReason,
    practiceAnswers,
    practiceEvaluations,
    evaluatingQuestionId,
    loadTargets,
    handleTargetTypeChange,
    handleSelectedTargetIdChange,
    runScan,
    addMissingSkill,
    generatePracticeQuestions,
    setPracticeAnswer,
    evaluatePracticeAnswer,
  };
}
