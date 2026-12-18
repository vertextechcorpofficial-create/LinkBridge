import { NextRequest, NextResponse } from "next/server";
import { safeErrorMessage } from "@/lib/api-error";
import { rateLimitRetryAfterMs, tooManyRequestsResponse } from "@/lib/rate-limit";
import {
  CAREER_READINESS_SCAN_RATE_LIMIT,
  getDailyAiQuotaRemaining,
} from "@/modules/freelancer/career-readiness/services/career-readiness-cache";
import { loadFreelancerReadinessContext } from "@/modules/freelancer/career-readiness/services/freelancer-readiness-loader";
import {
  resolveReadinessTarget,
  runOrLoadDeterministicScan,
} from "@/modules/freelancer/career-readiness/services/target-resolver";
import { scanRequestSchema } from "@/modules/freelancer/career-readiness/types/career-readiness.types";
import { requireFreelancerApiSession, resumeRequiredResponse } from "../_auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireFreelancerApiSession(req);
    if (!auth.ok) return auth.response;
    const { userId } = auth;

    const retryAfterMs = rateLimitRetryAfterMs(
      "career-readiness:scan",
      String(userId),
      CAREER_READINESS_SCAN_RATE_LIMIT.limit,
      CAREER_READINESS_SCAN_RATE_LIMIT.windowMs
    );
    if (retryAfterMs > 0) {
      return tooManyRequestsResponse(retryAfterMs);
    }

    const body = await req.json().catch(() => null);
    const parsed = scanRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid scan target payload." },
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

    const { scan } = await runOrLoadDeterministicScan({
      userId,
      profile: context.profile,
      primaryResume: context.primaryResume,
      resolvedTarget,
      forceRefresh: parsed.data.forceRefresh,
    });

    return NextResponse.json({
      status: "EVALUATING_TAXONOMY",
      scan,
      quotaRemainingToday: getDailyAiQuotaRemaining(userId),
    });
  } catch (err: unknown) {
    console.error("POST /api/freelancer/career-readiness/scan error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to run Career Readiness scan.") },
      { status: 500 }
    );
  }
}
