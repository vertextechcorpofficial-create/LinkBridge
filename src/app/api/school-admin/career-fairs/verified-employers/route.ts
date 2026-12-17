// src/app/api/school-admin/career-fairs/verified-employers/route.ts
import { NextRequest, NextResponse } from "next/server";
import { searchEligibleEmployersForEvent } from "@/modules/school-admin/career-fairs/services";
import {
  handleCareerFairApiError,
  parsePositiveIntParam,
  requireSchoolAdminUserId,
} from "../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireSchoolAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") ?? undefined;
    const rawEventId = searchParams.get("event_id");
    const eventId = rawEventId ? parsePositiveIntParam(rawEventId) ?? undefined : undefined;

    const employers = await searchEligibleEmployersForEvent(auth.userId, {
      eventId,
      search,
    });
    return NextResponse.json({ employers });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to search verified partner employers.");
  }
}
