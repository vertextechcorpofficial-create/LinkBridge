// src/app/api/freelancer/following/route.ts
import { NextRequest, NextResponse } from "next/server";
import {
  authenticateRequest,
  canReadFreelancerPortal,
  isFreelancerSession,
} from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import {
  getCompanyFollowerCount,
  getConfiguredTimeString,
  notifyCompanyOfNewFollower,
} from "./_helpers";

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

interface CompanyFollowerRow {
  company_follower_id: number;
  company_id: number;
  freelancer_user_id: number;
  notify_new_jobs?: number | boolean | null;
  created_at?: string | null;
}

interface FreelancerFollowerRow {
  freelancer_follower_id: number;
  company_id: number;
  freelancer_user_id: number;
  created_at?: string | null;
}

interface CompanySummary {
  company_id: number;
  company_name: string;
  company_code?: string | null;
  company_logo?: string | null;
  verification_status?: string | null;
  is_active?: number | boolean | null;
  is_public?: number | boolean | null;
  created_by_user_id?: number | null;
}

// GET — List companies followed by freelancer & companies following freelancer
export async function GET(req: NextRequest) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!canReadFreelancerPortal(session)) {
      return NextResponse.json({ error: "Freelancer account required." }, { status: 403 });
    }

    const userId = Number(session.userId);

    const [followingRows, followerRows] = await Promise.all([
      directusItems<CompanyFollowerRow>("vs_company_follower", {
        query: `filter[freelancer_user_id][_eq]=${userId}&fields=company_follower_id,company_id,notify_new_jobs,created_at&sort[]=-created_at&limit=-1`,
      }),
      directusItems<FreelancerFollowerRow>("vs_freelancer_follower", {
        query: `filter[freelancer_user_id][_eq]=${userId}&fields=freelancer_follower_id,company_id,created_at&sort[]=-created_at&limit=-1`,
      }),
    ]);

    const companyIds = [
      ...new Set([
        ...followingRows.map((r) => r.company_id),
        ...followerRows.map((r) => r.company_id),
      ]),
    ].filter(Boolean);

    const companies =
      companyIds.length > 0
        ? await directusItemsWhereIn<CompanySummary>(
            "vs_company",
            "company_id",
            companyIds,
            "company_id,company_name,company_code,company_logo,verification_status,is_active,is_public"
          )
        : [];

    const companyMap = new Map(companies.map((c) => [Number(c.company_id), c]));
    const followingCompanyIdSet = new Set(followingRows.map((r) => Number(r.company_id)));
    const followerCompanyIdSet = new Set(followerRows.map((r) => Number(r.company_id)));

    const following = followingRows.map((r) => {
      const company = companyMap.get(Number(r.company_id));
      return {
        company_id: Number(r.company_id),
        company_name: company?.company_name ?? "Unknown Company",
        company_code: company?.company_code ?? null,
        company_logo: company?.company_logo ?? null,
        verification_status: company?.verification_status ?? null,
        notify_new_jobs: r.notify_new_jobs === 1 || r.notify_new_jobs === true,
        is_mutual: followerCompanyIdSet.has(Number(r.company_id)),
        created_at: r.created_at ?? null,
      };
    });

    const followers = followerRows.map((r) => {
      const company = companyMap.get(Number(r.company_id));
      return {
        company_id: Number(r.company_id),
        company_name: company?.company_name ?? "Unknown Company",
        company_code: company?.company_code ?? null,
        company_logo: company?.company_logo ?? null,
        verification_status: company?.verification_status ?? null,
        is_mutual: followingCompanyIdSet.has(Number(r.company_id)),
        created_at: r.created_at ?? null,
      };
    });

    return NextResponse.json({ following, followers });
  } catch (error) {
    console.error("GET /api/freelancer/following error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to load following list.") },
      { status: 500 }
    );
  }
}

// POST — Follow a company
export async function POST(req: NextRequest) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!isFreelancerSession(session)) {
      return NextResponse.json({ error: "Freelancer account required." }, { status: 403 });
    }

    const userId = Number(session.userId);
    const body = await req.json().catch(() => ({}));
    const companyId = Number(body?.company_id);

    if (!Number.isFinite(companyId) || companyId <= 0) {
      return NextResponse.json({ error: "Valid company_id is required." }, { status: 400 });
    }

    // Validate target company exists and is active/public or verified
    const companies = await directusItems<CompanySummary>("vs_company", {
      query: `filter[company_id][_eq]=${companyId}&fields=company_id,company_name,company_code,verification_status,is_active,is_public,created_by_user_id&limit=1`,
    });
    const company = companies[0];
    if (!company) {
      return NextResponse.json({ error: "Company not found." }, { status: 404 });
    }
    const isActive = company.is_active === 1 || company.is_active === true;
    const isEligible =
      isActive &&
      (company.is_public === 1 ||
        company.is_public === true ||
        company.verification_status === "VERIFIED");
    if (!isEligible) {
      return NextResponse.json({ error: "This company cannot be followed right now." }, { status: 403 });
    }

    // Block self-follow if user created this company or is in vs_company_user
    if (Number(company.created_by_user_id) === userId) {
      return NextResponse.json({ error: "You cannot follow your own company." }, { status: 403 });
    }
    const membership = await directusItems<{ company_user_id: number }>("vs_company_user", {
      query: `filter[company_id][_eq]=${companyId}&filter[user_id][_eq]=${userId}&fields=company_user_id&limit=1`,
    });
    if (membership.length > 0) {
      return NextResponse.json({ error: "You cannot follow your own company." }, { status: 403 });
    }

    // Idempotency check
    const existing = await directusItems<CompanyFollowerRow>("vs_company_follower", {
      query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${userId}&fields=company_follower_id,notify_new_jobs&limit=1`,
    });

    if (existing.length === 0) {
      const now = await getConfiguredTimeString();
      const createRes = await fetch(`${DIRECTUS_BASE}/items/vs_company_follower`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          company_id: companyId,
          freelancer_user_id: userId,
          notify_new_jobs: 1,
          created_at: now,
          updated_at: now,
        }),
      });

      if (!createRes.ok) {
        const errText = await createRes.text().catch(() => "");
        // Ignore duplicate constraint race condition
        if (createRes.status !== 409 && !errText.toLowerCase().includes("unique")) {
          console.error("Failed to create vs_company_follower:", errText);
          return NextResponse.json({ error: "Failed to follow company." }, { status: 500 });
        }
      } else {
        // Fetch freelancer display name & notify company primary contact (non-blocking)
        void (async () => {
          try {
            const users = await directusItems<{ user_fname?: string; user_lname?: string }>("vs_user", {
              query: `filter[user_id][_eq]=${userId}&fields=user_fname,user_lname&limit=1`,
            });
            const u = users[0];
            const freelancerName = `${u?.user_fname ?? ""} ${u?.user_lname ?? ""}`.trim() || "A freelancer";
            await notifyCompanyOfNewFollower({
              companyId,
              companyName: company.company_name,
              companyCode: company.company_code,
              freelancerUserId: userId,
              freelancerName,
            });
          } catch (err) {
            console.error("[following] Non-blocking follower notification error:", err);
          }
        })();
      }
    }

    const [reciprocal, followerCount] = await Promise.all([
      directusItems<{ freelancer_follower_id: number }>("vs_freelancer_follower", {
        query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${userId}&fields=freelancer_follower_id&limit=1`,
      }),
      getCompanyFollowerCount(companyId),
    ]);

    return NextResponse.json({
      following: true,
      is_mutual: reciprocal.length > 0,
      follower_count: followerCount,
      notify_new_jobs:
        existing.length > 0
          ? existing[0].notify_new_jobs === 1 || existing[0].notify_new_jobs === true
          : true,
    });
  } catch (error) {
    console.error("POST /api/freelancer/following error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to follow company.") },
      { status: 500 }
    );
  }
}
