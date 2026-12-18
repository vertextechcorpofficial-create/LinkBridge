// src/app/api/vos-admin/career-fairs/[eventId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { PatchAdminEventSchema } from "@/modules/vos-admin/career-fairs/types/admin-career-fairs.schema";
import {
  getAdminCareerFairById,
  patchAdminCareerFair,
} from "@/modules/vos-admin/career-fairs/services";
import {
  handleAdminCareerFairError,
  parsePositiveIntParam,
  requireAdminUserId,
} from "../_http";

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

    const event = await getAdminCareerFairById(eventId);
    return NextResponse.json({ event });
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to load career fair event.");
  }
}

export async function PATCH(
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
    const parsed = PatchAdminEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid update payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const event = await patchAdminCareerFair(auth.adminId, eventId, parsed.data);
    return NextResponse.json({ event });
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to update career fair event.");
  }
}
