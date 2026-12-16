import { NextRequest, NextResponse } from "next/server";
import { createReviewReport } from "@/modules/public/company-profile/services/company-profile.service";
import { authenticateRequest } from "@/lib/authenticated-session";
import { toId } from "@/lib/server/route";
import { safeErrorMessage } from "@/lib/api-error";
import { reportReasons } from "@/modules/public/company-profile/reviews";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reportInput = z.object({
  reason_code: z.enum(Object.keys(reportReasons) as (keyof typeof reportReasons)[]),
  report_details: z.string().trim().nullish().transform(value => value || null),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ companyCode: string; reviewId: string }> }
) {
  try {
    const session = await authenticateRequest(req);
    const userId = toId(session?.userId);
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized: invalid or missing session" }, { status: 401 });
    }

    const { companyCode, reviewId } = await params;
    const rId = Number(reviewId);
    if (!Number.isSafeInteger(rId) || rId <= 0) {
      return NextResponse.json({ error: "Invalid review ID" }, { status: 400 });
    }

    const body = reportInput.safeParse(await req.json().catch(() => null));
    if (!body.success) {
      return NextResponse.json({ error: "Select a valid report reason and check the details." }, { status: 400 });
    }

    // Each submission creates a new pending case, including repeat reports.
    const newReport = await createReviewReport(companyCode, rId, body.data, userId);
    if (newReport === "OWN_REVIEW") {
      return NextResponse.json({ error: "You cannot report your own review." }, { status: 403 });
    }
    if (newReport === "REVIEW_NOT_FOUND") {
      return NextResponse.json({ error: "This review is no longer available." }, { status: 404 });
    }
    if (newReport === "REPEAT_NOT_SUPPORTED") {
      return NextResponse.json({
        error: "We couldn't save a new report. Your earlier report and its status are unchanged.",
      }, { status: 409 });
    }
    if (!newReport) {
      return NextResponse.json({ error: "Failed to submit review report" }, { status: 500 });
    }

    return NextResponse.json(newReport, { status: 201 });
  } catch (error: unknown) {
    console.error("API Error in company review report POST:", error);
    const message = safeErrorMessage(error, "Internal server error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
