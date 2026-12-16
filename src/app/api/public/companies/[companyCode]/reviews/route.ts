import { NextRequest, NextResponse } from "next/server";
import { getPublicCompanyByCode, getPublicCompanyReviews, createCompanyReview } from "@/modules/public/company-profile/services/company-profile.service";
import { authenticateRequest } from "@/lib/authenticated-session";
import { json, toId } from "@/lib/server/route";
import { safeErrorMessage } from "@/lib/api-error";
import { z } from "zod";
import { resolveOverallRating } from "@/modules/public/company-profile/reviews";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const detailedRating = z.number().int().min(1).max(5).nullish();
const reviewInput = z.object({
  employment_status: z.enum(["CURRENT_EMPLOYEE", "FORMER_EMPLOYEE", ""]).nullish().transform(value => value || null),
  job_title: z.string().trim().max(255).nullish(),
  overall_rating: z.number().min(0.5).max(5).multipleOf(0.5).nullish(),
  work_life_balance_rating: detailedRating,
  compensation_rating: detailedRating,
  management_rating: detailedRating,
  career_growth_rating: detailedRating,
  review_title: z.string().trim().max(255).nullish(),
  review_text: z.string().trim().min(1),
  pros: z.string().nullish(),
  cons: z.string().nullish(),
  is_anonymous: z.boolean().optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ companyCode: string }> }
) {
  try {
    const { companyCode } = await params;
    const [company, viewer] = await Promise.all([
      getPublicCompanyByCode(companyCode),
      authenticateRequest(req),
    ]);
    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const limit = searchParams.get("limit") ? Number(searchParams.get("limit")) : undefined;

    const reviews = await getPublicCompanyReviews(company.company_id, limit, toId(viewer?.userId));
    return json(reviews);
  } catch (error: unknown) {
    console.error("API Error in company reviews GET:", error);
    const message = safeErrorMessage(error, "Internal server error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ companyCode: string }> }
) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized: invalid or missing session" }, { status: 401 });
    }

    const userId = Number(session.userId);

    const { companyCode } = await params;
    const company = await getPublicCompanyByCode(companyCode);
    if (!company) {
      return NextResponse.json({ error: "Company not found" }, { status: 404 });
    }

    const input = reviewInput.safeParse(await req.json().catch(() => null));
    if (!input.success) {
      const issue = input.error.issues[0];
      return NextResponse.json({ error: `Please check the ${String(issue.path[0] ?? "review").replaceAll("_", " ")}.` }, { status: 400 });
    }

    const overall = resolveOverallRating(input.data);
    if (!overall) {
      return NextResponse.json({ error: "Choose an overall rating or rate at least one workplace category." }, { status: 400 });
    }
    const newReview = await createCompanyReview(company.company_id, { ...input.data, overall_rating: overall }, userId);
    if (!newReview) {
      return NextResponse.json({ error: "Failed to create review in database" }, { status: 500 });
    }

    return NextResponse.json(newReview, { status: 201 });
  } catch (error: unknown) {
    console.error("API Error in company reviews POST:", error);
    const message = safeErrorMessage(error, "Internal server error");
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
