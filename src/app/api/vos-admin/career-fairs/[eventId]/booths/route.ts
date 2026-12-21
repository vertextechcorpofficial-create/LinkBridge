// src/app/api/vos-admin/career-fairs/[eventId]/booths/route.ts
import { NextRequest, NextResponse } from "next/server";
import { AdminInviteEmployersSchema } from "@/modules/vos-admin/career-fairs/types/admin-career-fairs.schema";
import {
  inviteEmployersToAdminPlatformEvent,
  listAdminEventBoothsAndInvites,
} from "@/modules/vos-admin/career-fairs/services";
import {
  handleAdminCareerFairError,
  parsePositiveIntParam,
  requireAdminUserId,
} from "../../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const auth = await requireAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawId } = await context.params;
    const eventId = parsePositiveIntParam(rawId);
    if (!eventId) {
      return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
    }

    const data = await listAdminEventBoothsAndInvites(eventId);
    return NextResponse.json(data);
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to load employer booths.");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ eventId: string }> }
) {
  try {
    const auth = await requireAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawId } = await context.params;
    const eventId = parsePositiveIntParam(rawId);
    if (!eventId) {
      return NextResponse.json({ error: "Invalid event ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = AdminInviteEmployersSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid employer invitation payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const result = await inviteEmployersToAdminPlatformEvent(
      auth.adminId,
      eventId,
      parsed.data
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to invite partner employers.");
  }
}
