import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isFreelancerSession } from "@/lib/authenticated-session";

export type FreelancerAuthResult =
  | { ok: true; userId: number }
  | { ok: false; response: NextResponse };

export async function requireFreelancerApiSession(
  req: NextRequest
): Promise<FreelancerAuthResult> {
  const session = await authenticateRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }

  if (!isFreelancerSession(session)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: freelancer account required." },
        { status: 403 }
      ),
    };
  }

  const userId = Number(session.userId);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }

  return { ok: true, userId };
}

export function resumeRequiredResponse(hasAnyResume: boolean): NextResponse {
  return NextResponse.json(
    {
      error: hasAnyResume
        ? "Select a primary resume in your profile before running a Career Readiness scan."
        : "Upload a primary resume in your profile before running a Career Readiness scan.",
      code: "RESUME_REQUIRED",
      hasAnyResume,
    },
    { status: 422 }
  );
}
