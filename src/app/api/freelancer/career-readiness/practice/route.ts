import { NextRequest, NextResponse } from "next/server";
import { safeErrorMessage } from "@/lib/api-error";
import { rateLimitRetryAfterMs, tooManyRequestsResponse } from "@/lib/rate-limit";
import {
  evaluateScreeningAnswer,
  generateScreeningQuestions,
} from "@/modules/freelancer/career-readiness/services/career-readiness-ai";
import {
  CAREER_READINESS_SCAN_RATE_LIMIT,
  consumeDailyAiQuota,
  getDailyAiQuotaRemaining,
} from "@/modules/freelancer/career-readiness/services/career-readiness-cache";
import { loadFreelancerReadinessContext } from "@/modules/freelancer/career-readiness/services/freelancer-readiness-loader";
import {
  resolveReadinessTarget,
  runOrLoadDeterministicScan,
} from "@/modules/freelancer/career-readiness/services/target-resolver";
import { practiceRequestSchema } from "@/modules/freelancer/career-readiness/types/career-readiness.types";
import { requireFreelancerApiSession, resumeRequiredResponse } from "../_auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireFreelancerApiSession(req);
    if (!auth.ok) return auth.response;
    const { userId } = auth;

    const retryAfterMs = rateLimitRetryAfterMs(
      "career-readiness:practice",
      String(userId),
      CAREER_READINESS_SCAN_RATE_LIMIT.limit,
      CAREER_READINESS_SCAN_RATE_LIMIT.windowMs
    );
    if (retryAfterMs > 0) {
      return tooManyRequestsResponse(retryAfterMs);
    }

    const body = await req.json().catch(() => null);
    const parsed = practiceRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid screening practice payload." },
        { status: 400 }
      );
    }

    const context = await loadFreelancerReadinessContext(userId);
    if (!context.primaryResume) {
      return resumeRequiredResponse(context.hasAnyResume);
    }

    const resolvedTarget = await resolveReadinessTarget(
      parsed.data.targetType,
      parsed.data.targetId
    );
    if (!resolvedTarget) {
      return NextResponse.json(
        { error: "Selected role or job posting was not found." },
        { status: 404 }
      );
    }

    const quota = consumeDailyAiQuota(userId);
    if (!quota.allowed) {
      return NextResponse.json({
        status: "AI_UNAVAILABLE_FALLBACK",
        questions: [],
        evaluation: null,
        fallbackReason:
          "Daily AI practice quota reached (20/day). Deterministic gap analysis remains available.",
        quotaRemainingToday: 0,
      });
    }

    if (parsed.data.action === "generate") {
      const { scan } = await runOrLoadDeterministicScan({
        userId,
        profile: context.profile,
        primaryResume: context.primaryResume,
        resolvedTarget,
      });

      const matchedSkills = [...scan.matchedRequiredSkills, ...scan.matchedPreferredSkills].map(
        (s) => s.skill_name
      );
      const missingSkills = [...scan.missingRequiredSkills, ...scan.missingPreferredSkills].map(
        (s) => s.skill_name
      );

      const generated = await generateScreeningQuestions({
        targetTitle: resolvedTarget.targetTitle,
        matchedSkills,
        missingSkills,
        existingJobQuestions: resolvedTarget.existingJobQuestions,
        userId,
      });

      return NextResponse.json({
        status: generated.status,
        questions: generated.questions,
        fallbackReason: generated.fallbackReason,
        quotaRemainingToday: getDailyAiQuotaRemaining(userId),
      });
    }

    const evaluated = await evaluateScreeningAnswer({
      targetTitle: resolvedTarget.targetTitle,
      question: parsed.data.question,
      focusSkill: parsed.data.focusSkill,
      answer: parsed.data.answer,
      evidencedSkills: context.profile.skills.map((s) => s.skill_name),
      userId,
    });

    return NextResponse.json({
      status: evaluated.status,
      evaluation: evaluated.evaluation,
      fallbackReason: evaluated.fallbackReason,
      quotaRemainingToday: getDailyAiQuotaRemaining(userId),
    });
  } catch (err: unknown) {
    console.error("POST /api/freelancer/career-readiness/practice error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to process screening practice.") },
      { status: 500 }
    );
  }
}
