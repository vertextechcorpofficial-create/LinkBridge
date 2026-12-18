// src/app/api/freelancer/career-fairs/_http.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isFreelancerSession } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { DirectusError } from "@/lib/server/directus";
import { FreelancerCareerFairError } from "@/modules/freelancer/career-fairs/services/freelancer-career-fairs.service";

export function parsePositiveIntId(raw: string): number | null {
  if (!/^\d+$/u.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export async function resolveFreelancerSession(req: NextRequest) {
  const session = await authenticateRequest(req);
  if (!session) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }
  if (!isFreelancerSession(session)) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Freelancer / Student account required." },
        { status: 403 }
      ),
    };
  }
  const userId = Number(session.userId);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid session." }, { status: 401 }),
    };
  }
  return { ok: true as const, userId };
}

export function mapFreelancerCareerFairError(
  error: unknown,
  fallback: string
): NextResponse {
  if (error instanceof FreelancerCareerFairError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof DirectusError) {
    const status = error.status >= 400 && error.status < 600 ? error.status : 502;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ error: safeErrorMessage(error, fallback) }, { status: 500 });
}
