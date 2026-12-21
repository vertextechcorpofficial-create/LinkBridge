// src/app/api/public/companies/[companyCode]/followers/route.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/authenticated-session";
import { directusItems } from "@/lib/server/directus";
import { safeErrorMessage } from "@/lib/api-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ companyCode: string }> }
) {
  try {
    const { companyCode } = await context.params;
    const code = companyCode?.trim();
    if (!code) {
      return NextResponse.json({ error: "companyCode is required." }, { status: 400 });
    }

    const companies = await directusItems<{ company_id: number }>("vs_company", {
      query: `filter[company_code][_eq]=${encodeURIComponent(code)}&fields=company_id&limit=1`,
    });
    const companyId = companies[0]?.company_id;
    if (!companyId) {
      return NextResponse.json({ error: "Company not found." }, { status: 404 });
    }

    const followerRows = await directusItems<{
      company_follower_id: number;
      freelancer_user_id: number;
      notify_new_jobs?: number | boolean | null;
    }>("vs_company_follower", {
      query: `filter[company_id][_eq]=${companyId}&fields=company_follower_id,freelancer_user_id,notify_new_jobs&limit=-1`,
    });

    const followerCount = followerRows.length;
    const session = await authenticateRequest(req).catch(() => null);

    let isFollowing = false;
    let notifyNewJobs = true;
    let isMutual = false;

    if (session?.userId) {
      const uid = Number(session.userId);
      const mine = followerRows.find((r) => Number(r.freelancer_user_id) === uid);
      if (mine) {
        isFollowing = true;
        notifyNewJobs = mine.notify_new_jobs === 1 || mine.notify_new_jobs === true;

        const reciprocal = await directusItems<{ freelancer_follower_id: number }>(
          "vs_freelancer_follower",
          {
            query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${uid}&fields=freelancer_follower_id&limit=1`,
          }
        );
        isMutual = reciprocal.length > 0;
      }
    }

    return NextResponse.json({
      company_id: Number(companyId),
      follower_count: followerCount,
      is_following: isFollowing,
      notify_new_jobs: notifyNewJobs,
      is_mutual: isMutual,
    });
  } catch (error) {
    console.error("GET /api/public/companies/[companyCode]/followers error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to load follower status.") },
      { status: 500 }
    );
  }
}
