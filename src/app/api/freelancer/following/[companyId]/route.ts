// src/app/api/freelancer/following/[companyId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isFreelancerSession } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { directusItems } from "@/lib/server/directus";
import { getCompanyFollowerCount, getConfiguredTimeString } from "../_helpers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIRECTUS_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

function getHeaders(): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (DIRECTUS_TOKEN) h["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;
  return h;
}

// PATCH — Toggle notify_new_jobs for a followed company
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ companyId: string }> }
) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!isFreelancerSession(session)) {
      return NextResponse.json({ error: "Freelancer account required." }, { status: 403 });
    }

    const { companyId: rawCompanyId } = await context.params;
    const companyId = Number(rawCompanyId);
    if (!Number.isFinite(companyId) || companyId <= 0) {
      return NextResponse.json({ error: "Invalid companyId." }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    if (typeof body?.notify_new_jobs !== "boolean") {
      return NextResponse.json({ error: "notify_new_jobs boolean is required." }, { status: 400 });
    }

    const userId = Number(session.userId);
    const existing = await directusItems<{ company_follower_id: number }>("vs_company_follower", {
      query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${userId}&fields=company_follower_id&limit=1`,
    });
    if (existing.length === 0) {
      return NextResponse.json({ error: "Follow relationship not found." }, { status: 404 });
    }

    const now = await getConfiguredTimeString();
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_company_follower/${existing[0].company_follower_id}`,
      {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({
          notify_new_jobs: body.notify_new_jobs ? 1 : 0,
          updated_at: now,
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({ error: "Failed to update notification setting." }, { status: 500 });
    }

    return NextResponse.json({ notify_new_jobs: body.notify_new_jobs });
  } catch (error) {
    console.error("PATCH /api/freelancer/following/[companyId] error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to update notification setting.") },
      { status: 500 }
    );
  }
}

// DELETE — Unfollow a company
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ companyId: string }> }
) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!isFreelancerSession(session)) {
      return NextResponse.json({ error: "Freelancer account required." }, { status: 403 });
    }

    const { companyId: rawCompanyId } = await context.params;
    const companyId = Number(rawCompanyId);
    if (!Number.isFinite(companyId) || companyId <= 0) {
      return NextResponse.json({ error: "Invalid companyId." }, { status: 400 });
    }

    const userId = Number(session.userId);
    const existing = await directusItems<{ company_follower_id: number }>("vs_company_follower", {
      query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${userId}&fields=company_follower_id&limit=1`,
    });

    if (existing.length > 0) {
      const delRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_company_follower/${existing[0].company_follower_id}`,
        { method: "DELETE", headers: getHeaders() }
      );
      if (!delRes.ok && delRes.status !== 404) {
        return NextResponse.json({ error: "Failed to unfollow company." }, { status: 500 });
      }
    }

    const followerCount = await getCompanyFollowerCount(companyId);
    return NextResponse.json({ following: false, follower_count: followerCount });
  } catch (error) {
    console.error("DELETE /api/freelancer/following/[companyId] error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to unfollow company.") },
      { status: 500 }
    );
  }
}
