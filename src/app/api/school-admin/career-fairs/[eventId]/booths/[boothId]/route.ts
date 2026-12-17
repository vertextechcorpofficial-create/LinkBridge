// src/app/api/school-admin/career-fairs/[eventId]/booths/[boothId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { ReviewEmployerBoothSchema } from "@/modules/school-admin/career-fairs/types/career-fairs.schema";
import { reviewEventEmployerBooth } from "@/modules/school-admin/career-fairs/services";
import {
  handleCareerFairApiError,
  parsePositiveIntParam,
  requireSchoolAdminUserId,
} from "../../../_http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ eventId: string; boothId: string }> }
) {
  try {
    const auth = await requireSchoolAdminUserId(req);
    if (!auth.ok) return auth.response;

    const { eventId: rawEventId, boothId: rawBoothId } = await context.params;
    const eventId = parsePositiveIntParam(rawEventId);
    const boothId = parsePositiveIntParam(rawBoothId);
    if (!eventId || !boothId) {
      return NextResponse.json({ error: "Invalid event or booth ID." }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const parsed = ReviewEmployerBoothSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid booth review payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const booths = await reviewEventEmployerBooth(
      auth.userId,
      eventId,
      boothId,
      parsed.data
    );
    return NextResponse.json({ booths });
  } catch (error: unknown) {
    return handleCareerFairApiError(error, "Failed to update employer booth.");
  }
}
