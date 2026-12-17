// src/app/api/school-admin/career-fairs/[eventId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { PatchCareerFairEventSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import {
  getOwnedSchoolCareerFair,
  patchSchoolCareerFair,
} from "@/modules/school-admin/career-fairs/services";
import {
  handleCareerFairApiError,
  parsePositiveIntParam,
  requireSchoolAdminUserId,
} from "../_http";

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

    const result = await getOwnedSchoolCareerFair(auth.userId, eventId);
    return NextResponse.json(result);
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to load career fair event.");
  }
}

export async function PATCH(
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

    const body = await req.json().catch(() => null);
    const parsed = PatchCareerFairEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid update payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const event = await patchSchoolCareerFair(auth.userId, eventId, parsed.data);
    return NextResponse.json({ event });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to update career fair event.");
  }
}
