// src/app/api/school-admin/career-fairs/_http.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isSchoolAdminSession } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { DirectusError } from "@/lib/server/directus";
import { CareerFairAppError } from "@/modules/school-admin/career-fairs/services";

export async function requireSchoolAdminUserId(
  req: NextRequest
): Promise<{ ok: true; userId: number } | { ok: false; response: NextResponse }> {
  const session = await authenticateRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized." }, { status: 401 }),
    };
  }
  if (!isSchoolAdminSession(session)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Forbidden: school admin role required." },
        { status: 403 }
      ),
    };
  }
  const userId = Number(session.userId);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid session identity." }, { status: 401 }),
    };
  }
  return { ok: true, userId };
}

export function parsePositiveIntParam(raw: string): number | null {
  if (!/^\d+$/u.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function handleCareerFairApiError(
  error: unknown,
  fallbackMessage: string
): NextResponse {
  if (error instanceof CareerFairAppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof DirectusError) {
    const status = error.status >= 400 && error.status < 600 ? error.status : 502;
    return NextResponse.json({ error: error.message }, { status });
  }
  const message = safeErrorMessage(error, fallbackMessage);
  return NextResponse.json({ error: message }, { status: 500 });
}
