// src/app/api/vos-admin/career-fairs/[eventId]/booths/[boothId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { AdminReviewBoothSchema } from "@/modules/vos-admin/career-fairs/types/admin-career-fairs.schema";
import { reviewAdminEventBooth } from "@/modules/vos-admin/career-fairs/services";
import {
  handleAdminCareerFairError,
  parsePositiveIntParam,
  requireAdminUserId,
} from "../../../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ eventId: string; boothId: string }> }
) {
  try {
    const auth = await requireAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawEventId, boothId: rawBoothId } = await context.params;
    const eventId = parsePositiveIntParam(rawEventId);
    const boothId = parsePositiveIntParam(rawBoothId);
    if (!eventId || !boothId) {
      return NextResponse.json({ error: "Invalid event or booth ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = AdminReviewBoothSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid booth review payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const booths = await reviewAdminEventBooth(
      auth.adminId,
      eventId,
      boothId,
      parsed.data
    );
    return NextResponse.json({ booths });
  } catch (error: unknown) {
    return handleAdminCareerFairError(error, "Failed to update employer booth.");
  }
}
