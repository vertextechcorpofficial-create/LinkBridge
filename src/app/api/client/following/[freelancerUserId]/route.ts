// src/app/api/client/following/[freelancerUserId]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isClientSession } from "@/lib/authenticated-session";
import { checkCompanyVerificationStatus } from "@/lib/status-validator";
import { safeErrorMessage } from "@/lib/api-error";
import { directusItems } from "@/lib/server/directus";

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

// DELETE — Unfollow a freelancer
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ freelancerUserId: string }> }
) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!isClientSession(session)) {
      return NextResponse.json({ error: "Client account required." }, { status: 403 });
    }

    const userId = Number(session.userId);
    const { companyId } = await checkCompanyVerificationStatus(userId);
    if (!companyId) {
      return NextResponse.json({ error: "No company associated." }, { status: 403 });
    }

    const { freelancerUserId: rawId } = await context.params;
    const freelancerUserId = Number(rawId);
    if (!Number.isFinite(freelancerUserId) || freelancerUserId <= 0) {
      return NextResponse.json({ error: "Invalid freelancerUserId." }, { status: 400 });
    }

    const existing = await directusItems<{ freelancer_follower_id: number }>(
      "vs_freelancer_follower",
      {
        query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${freelancerUserId}&fields=freelancer_follower_id&limit=1`,
      }
    );

    if (existing.length > 0) {
      const delRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_freelancer_follower/${existing[0].freelancer_follower_id}`,
        { method: "DELETE", headers: getHeaders() }
      );
      if (!delRes.ok && delRes.status !== 404) {
        return NextResponse.json({ error: "Failed to unfollow talent." }, { status: 500 });
      }
    }

    return NextResponse.json({ following: false });
  } catch (error) {
    console.error("DELETE /api/client/following/[freelancerUserId] error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to unfollow talent.") },
      { status: 500 }
    );
  }
}
