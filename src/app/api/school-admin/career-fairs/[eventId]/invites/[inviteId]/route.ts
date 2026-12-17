// src/app/api/school-admin/career-fairs/[eventId]/invites/[inviteId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { RevokeEmployerInviteSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import { revokeEventEmployerInvite } from "@/modules/school-admin/career-fairs/services";
import {
  handleCareerFairApiError,
  parsePositiveIntParam,
  requireSchoolAdminUserId,
} from "../../../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ eventId: string; inviteId: string }> }
) {
  try {
    const auth = await requireSchoolAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawEventId, inviteId: rawInviteId } = await context.params;
    const eventId = parsePositiveIntParam(rawEventId);
    const inviteId = parsePositiveIntParam(rawInviteId);
    if (!eventId || !inviteId) {
      return NextResponse.json({ error: "Invalid event or invite ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = RevokeEmployerInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invite action." },
        { status: 400 }
      );
    }

    const invites = await revokeEventEmployerInvite(auth.userId, eventId, inviteId);
    return NextResponse.json({ invites });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to revoke employer invitation.");
  }
}
