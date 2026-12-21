// src/app/api/client/following/route.ts
import { NextRequest, NextResponse } from "next/server";
import {
  authenticateRequest,
  canReadClientPortal,
  isClientSession,
} from "@/lib/authenticated-session";
import { checkCompanyVerificationStatus } from "@/lib/status-validator";
import { safeErrorMessage } from "@/lib/api-error";
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import {
  getConfiguredTimeString,
  maskEmail,
  notifyFreelancerOfNewFollower,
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
  created_at?: string | null;
}

interface FreelancerFollowerRow {
  freelancer_follower_id: number;
  company_id: number;
  freelancer_user_id: number;
  acted_by_user_id?: number | null;
  created_at?: string | null;
}

interface UserRow {
  user_id: number;
  user_fname?: string | null;
  user_lname?: string | null;
  user_email?: string | null;
  profile_image_url?: string | null;
  user_city?: string | null;
  user_province?: string | null;
}

interface ProfileRow {
  user_id: number;
  profile_headline?: string | null;
  profile_visibility?: string | null;
}

// GET — List company's followers & freelancers followed by the company
export async function GET(req: NextRequest) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!canReadClientPortal(session)) {
      return NextResponse.json({ error: "Client account required." }, { status: 403 });
    }

    const userId = Number(session.userId);
    const { isVerified, verification_status, companyId } = await checkCompanyVerificationStatus(userId);
    if (!isVerified) {
      return NextResponse.json(
        { error: `Company not verified: ${verification_status}`, followers: [], following: [] },
        { status: 403 }
      );
    }
    if (!companyId) {
      return NextResponse.json({ followers: [], following: [] });
    }

    const [followerRows, followingRows] = await Promise.all([
      directusItems<CompanyFollowerRow>("vs_company_follower", {
        query: `filter[company_id][_eq]=${companyId}&fields=company_follower_id,freelancer_user_id,created_at&sort[]=-created_at&limit=-1`,
      }),
      directusItems<FreelancerFollowerRow>("vs_freelancer_follower", {
        query: `filter[company_id][_eq]=${companyId}&fields=freelancer_follower_id,freelancer_user_id,created_at&sort[]=-created_at&limit=-1`,
      }),
    ]);

    const userIds = [
      ...new Set([
        ...followerRows.map((r) => Number(r.freelancer_user_id)),
        ...followingRows.map((r) => Number(r.freelancer_user_id)),
      ]),
    ].filter(Boolean);

    const [users, profiles] =
      userIds.length > 0
        ? await Promise.all([
            directusItemsWhereIn<UserRow>(
              "vs_user",
              "user_id",
              userIds,
              "user_id,user_fname,user_lname,user_email,profile_image_url,user_city,user_province"
            ),
            directusItemsWhereIn<ProfileRow>(
              "vs_job_seeker_profile",
              "user_id",
              userIds,
              "user_id,profile_headline,profile_visibility"
            ),
          ])
        : [[], []];

    const usersMap = new Map(users.map((u) => [Number(u.user_id), u]));
    const profilesMap = new Map(profiles.map((p) => [Number(p.user_id), p]));
    const followerIdSet = new Set(followerRows.map((r) => Number(r.freelancer_user_id)));
    const followingIdSet = new Set(followingRows.map((r) => Number(r.freelancer_user_id)));

    const isEmployerVisible = (uid: number) => {
      const vis = profilesMap.get(uid)?.profile_visibility;
      return vis === "Public" || vis === "Recruiters Only";
    };

    const followers = followerRows
      .filter((r) => isEmployerVisible(Number(r.freelancer_user_id)))
      .map((r) => {
        const uid = Number(r.freelancer_user_id);
        const user = usersMap.get(uid);
        const profile = profilesMap.get(uid);
        return {
          freelancer_user_id: uid,
          full_name: `${user?.user_fname ?? ""} ${user?.user_lname ?? ""}`.trim() || "Freelancer",
          email_masked: maskEmail(user?.user_email),
          profile_image_url: user?.profile_image_url ?? null,
          profile_headline: profile?.profile_headline ?? null,
          city: user?.user_city ?? null,
          province: user?.user_province ?? null,
          is_mutual: followingIdSet.has(uid),
          created_at: r.created_at ?? null,
        };
      });

    const following = followingRows.map((r) => {
      const uid = Number(r.freelancer_user_id);
      const user = usersMap.get(uid);
      const profile = profilesMap.get(uid);
      return {
        freelancer_user_id: uid,
        full_name: `${user?.user_fname ?? ""} ${user?.user_lname ?? ""}`.trim() || "Freelancer",
        email_masked: maskEmail(user?.user_email),
        profile_image_url: user?.profile_image_url ?? null,
        profile_headline: profile?.profile_headline ?? null,
        is_mutual: followerIdSet.has(uid),
        created_at: r.created_at ?? null,
      };
    });

    return NextResponse.json({ followers, following });
  } catch (error) {
    console.error("GET /api/client/following error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to load followers.") },
      { status: 500 }
    );
  }
}

// POST — Verified company follows a freelancer
export async function POST(req: NextRequest) {
  try {
    const session = await authenticateRequest(req);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
    if (!isClientSession(session)) {
      return NextResponse.json({ error: "Client account required." }, { status: 403 });
    }

    const userId = Number(session.userId);
    const { isVerified, verification_status, companyId } = await checkCompanyVerificationStatus(userId);
    if (!isVerified || !companyId) {
      return NextResponse.json(
        { error: `Only verified companies can follow freelancers (${verification_status}).` },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const freelancerUserId = Number(body?.freelancer_user_id);
    if (!Number.isFinite(freelancerUserId) || freelancerUserId <= 0) {
      return NextResponse.json({ error: "Valid freelancer_user_id is required." }, { status: 400 });
    }

    if (freelancerUserId === userId) {
      return NextResponse.json({ error: "You cannot follow yourself." }, { status: 403 });
    }

    const ownMember = await directusItems<{ company_user_id: number }>("vs_company_user", {
      query: `filter[company_id][_eq]=${companyId}&filter[user_id][_eq]=${freelancerUserId}&fields=company_user_id&limit=1`,
    });
    if (ownMember.length > 0) {
      return NextResponse.json(
        { error: "You cannot follow a member of your own company." },
        { status: 403 }
      );
    }

    const existing = await directusItems<FreelancerFollowerRow>("vs_freelancer_follower", {
      query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${freelancerUserId}&fields=freelancer_follower_id&limit=1`,
    });

    if (existing.length === 0) {
      const now = await getConfiguredTimeString();
      const createRes = await fetch(`${DIRECTUS_BASE}/items/vs_freelancer_follower`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          company_id: companyId,
          freelancer_user_id: freelancerUserId,
          acted_by_user_id: userId,
          created_at: now,
          updated_at: now,
        }),
      });

      if (!createRes.ok) {
        const errText = await createRes.text().catch(() => "");
        if (createRes.status !== 409 && !errText.toLowerCase().includes("unique")) {
          console.error("Failed to create vs_freelancer_follower:", errText);
          return NextResponse.json({ error: "Failed to follow talent." }, { status: 500 });
        }
      } else {
        // Notify freelancer (non-blocking)
        void (async () => {
          try {
            const companies = await directusItems<{ company_name?: string; company_code?: string }>(
              "vs_company",
              {
                query: `filter[company_id][_eq]=${companyId}&fields=company_name,company_code&limit=1`,
              }
            );
            const c = companies[0];
            await notifyFreelancerOfNewFollower({
              companyId,
              companyName: c?.company_name ?? "A verified company",
              companyCode: c?.company_code ?? null,
              freelancerUserId,
            });
          } catch (err) {
            console.error("[client/following] Non-blocking notification error:", err);
          }
        })();
      }
    }

    const reciprocal = await directusItems<{ company_follower_id: number }>("vs_company_follower", {
      query: `filter[company_id][_eq]=${companyId}&filter[freelancer_user_id][_eq]=${freelancerUserId}&fields=company_follower_id&limit=1`,
    });

    return NextResponse.json({
      following: true,
      is_mutual: reciprocal.length > 0,
    });
  } catch (error) {
    console.error("POST /api/client/following error:", error);
    return NextResponse.json(
      { error: safeErrorMessage(error, "Failed to follow talent.") },
      { status: 500 }
    );
  }
}
