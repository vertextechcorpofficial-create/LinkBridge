// src/app/api/school-admin/career-fairs/[eventId]/booths/route.ts
import { NextRequest, NextResponse } from "next/server";
import { InviteEmployersToEventSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import {
  inviteEmployersToEvent,
  listEventEmployerBooths,
  listEventEmployerInvites,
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

    const [booths, invites] = await Promise.all([
      listEventEmployerBooths(auth.userId, eventId),
      listEventEmployerInvites(auth.userId, eventId),
    ]);
    return NextResponse.json({ booths, invites });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to load employer booths.");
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

    const body = await req.json().catch(() => null);
    const parsed = InviteEmployersToEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid employer invitation payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await inviteEmployersToEvent(auth.userId, eventId, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to invite partner employers.");
  }
}
