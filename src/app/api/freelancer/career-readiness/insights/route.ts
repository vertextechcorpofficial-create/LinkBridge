import { NextRequest, NextResponse } from "next/server";
import { safeErrorMessage } from "@/lib/api-error";
import { rateLimitRetryAfterMs, tooManyRequestsResponse } from "@/lib/rate-limit";
import { generateCareerReadinessInsights } from "@/modules/freelancer/career-readiness/services/career-readiness-ai";
import {
  CAREER_READINESS_INSIGHTS_RATE_LIMIT,
  consumeDailyAiQuota,
  getDailyAiQuotaRemaining,
  insightsCache,
} from "@/modules/freelancer/career-readiness/services/career-readiness-cache";
import { loadFreelancerReadinessContext } from "@/modules/freelancer/career-readiness/services/freelancer-readiness-loader";
import {
  resolveReadinessTarget,
  runOrLoadDeterministicScan,
} from "@/modules/freelancer/career-readiness/services/target-resolver";
import {
  insightsRequestSchema,
  type InsightsResponse,
} from "@/modules/freelancer/career-readiness/types/career-readiness.types";
import { requireFreelancerApiSession, resumeRequiredResponse } from "../_auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireFreelancerApiSession(req);
    if (!auth.ok) return auth.response;
    const { userId } = auth;

    const retryAfterMs = rateLimitRetryAfterMs(
      "career-readiness:insights",
      String(userId),
      CAREER_READINESS_INSIGHTS_RATE_LIMIT.limit,
      CAREER_READINESS_INSIGHTS_RATE_LIMIT.windowMs
    );
    if (retryAfterMs > 0) {
      return tooManyRequestsResponse(retryAfterMs);
    }

    const body = await req.json().catch(() => null);
    const parsed = insightsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid insights request payload." },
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

    const { scan, resumeText } = await runOrLoadDeterministicScan({
      userId,
      profile: context.profile,
      primaryResume: context.primaryResume,
      resolvedTarget,
      forceRefresh: parsed.data.forceRefresh,
    });

    const targetKey = `${resolvedTarget.targetType}:${resolvedTarget.targetId}`;
    const cacheKey = `${userId}:${targetKey}:${scan.fingerprint}`;

    if (!parsed.data.forceRefresh) {
      const cached = insightsCache.get(cacheKey);
      if (cached) {
        return NextResponse.json({
          ...cached,
          cached: true,
          quotaRemainingToday: getDailyAiQuotaRemaining(userId),
        } satisfies InsightsResponse);
      }
    }

    const quota = consumeDailyAiQuota(userId);
    if (!quota.allowed) {
      const fallback: InsightsResponse = {
        status: "AI_UNAVAILABLE_FALLBACK",
        insights: null,
        fallbackReason:
          "Daily AI insight quota reached (20/day). Deterministic readiness score and skill gaps remain available.",
        cached: false,
        quotaRemainingToday: 0,
      };
      return NextResponse.json(fallback);
    }

    const aiResult = await generateCareerReadinessInsights({
      scan,
      profile: context.profile,
      resumeText,
      userId,
    });

    const responsePayload: InsightsResponse = {
      status: aiResult.status,
      insights: aiResult.insights,
      fallbackReason: aiResult.status === "AI_UNAVAILABLE_FALLBACK" ? aiResult.fallbackReason : null,
      cached: false,
      quotaRemainingToday: quota.remaining,
    };

    if (aiResult.status === "COMPLETED") {
      insightsCache.set(cacheKey, responsePayload);
    }

    return NextResponse.json(responsePayload);
  } catch (err: unknown) {
    console.error("POST /api/freelancer/career-readiness/insights error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to generate AI career insights.") },
      { status: 500 }
    );
  }
}
