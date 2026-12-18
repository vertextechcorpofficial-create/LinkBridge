// src/app/api/vos-admin/career-fairs/verified-employers/route.ts
import { NextRequest, NextResponse } from "next/server";
import { searchAdminEligibleEmployers } from "@/modules/vos-admin/career-fairs/services";
import {
  handleAdminCareerFairError,
  parsePositiveIntParam,
  requireAdminUserId,
} from "../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") ?? undefined;
    const rawEventId = searchParams.get("event_id");
    const eventId = rawEventId ? parsePositiveIntParam(rawEventId) ?? undefined : undefined;

    const employers = await searchAdminEligibleEmployers({ eventId, search });
    return NextResponse.json({ employers });
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to search verified partner employers.");
  }
}
