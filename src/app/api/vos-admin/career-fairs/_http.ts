// src/app/api/vos-admin/career-fairs/_http.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { DirectusError } from "@/lib/server/directus";
import { AdminCareerFairAppError } from "@/modules/vos-admin/career-fairs/services";

export async function requireAdminUserId(
  req: NextRequest
): Promise<{ ok: true; adminId: number } | { ok: false; response: NextResponse }> {
  const auth = await requireAdministrator(req);
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized: administrator access required." }, { status: 401 }),
    };
  }
  return { ok: true, adminId: auth.adminId };
}

export function parsePositiveIntParam(raw: string): number | null {
  if (!/^\d+$/u.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export function handleAdminCareerFairError(
  error: unknown,
  fallbackMessage: string
): NextResponse {
  if (error instanceof AdminCareerFairAppError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof DirectusError) {
    const status = error.status >= 400 && error.status < 600 ? error.status : 502;
    return NextResponse.json({ error: error.message }, { status });
  }
  return NextResponse.json({ error: safeErrorMessage(error, fallbackMessage) }, { status: 500 });
}
