// src/app/api/school-admin/career-fairs/[eventId]/cohorts/route.ts
import { NextRequest, NextResponse } from "next/server";
import { DispatchStudentCohortInvitesSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import {
  dispatchEventStudentCohortInvites,
  getEventStudentCohortOverview,
} from "@/modules/school-admin/career-fairs/services";
import {
  handleCareerFairApiError,
  parsePositiveIntParam,
  requireSchoolAdminUserId,
} from "../../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const auth = await requireSchoolAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawId } = await context.params;
    const eventId = parsePositiveIntParam(rawId);
    if (!eventId) {
      return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const courseIdsRaw = searchParams.get("course_ids");
    const yearsRaw = searchParams.get("school_years");
    const includeAlumniRaw = searchParams.get("include_alumni");

    const overrideFilter: {
      course_ids?: number[] | null;
      school_years?: string[] | null;
      include_alumni?: boolean;
    } = {};

    if (courseIdsRaw !== null) {
      const ids = courseIdsRaw
        .split(",")
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isSafeInteger(n) && n > 0);
      overrideFilter.course_ids = ids.length > 0 ? ids : null;
    }
    if (yearsRaw !== null) {
      const years = yearsRaw
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);
      overrideFilter.school_years = years.length > 0 ? years : null;
    }
    if (includeAlumniRaw !== null) {
      overrideFilter.include_alumni = includeAlumniRaw === "true" || includeAlumniRaw === "1";
    }

    const hasOverride = Object.keys(overrideFilter).length > 0;
    const overview = await getEventStudentCohortOverview(
      auth.userId,
      eventId,
      hasOverride ? overrideFilter : undefined
    );
    return NextResponse.json({ overview });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to load student cohort overview.");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const auth = await requireSchoolAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawId } = await context.params;
    const eventId = parsePositiveIntParam(rawId);
    if (!eventId) {
      return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = DispatchStudentCohortInvitesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid cohort invitation payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await dispatchEventStudentCohortInvites(
      auth.userId,
      eventId,
      parsed.data
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to dispatch student cohort invitations.");
  }
}
