// src/app/api/client/talent-search/explain/route.ts

import { restricted } from "@/modules/trust-safety/server/safety";
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isClientSession } from "@/lib/authenticated-session";
import { checkCompanyVerificationStatus } from "@/lib/status-validator";
import {
  generateMatchExplanation,
  generateCandidateSuitability,
  ExplainCandidate,
} from "@/lib/gemini/matchExplainer";
import { directusItems } from "@/lib/server/directus";
import { toId } from "@/lib/server/route";
import { getCachedExplanation, setCachedExplanation } from "../search-ranking-cache";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ExplainProfileRow {
  profile_id: number;
  user_id: number;
  profile_headline?: string | null;
  professional_summary?: string | null;
  profile_visibility?: string | null;
}

interface ExplainSkillRow {
  skill_id?: { skill_name?: string | null } | null;
}

interface ExplainWorkRow {
  start_date?: string | null;
  end_date?: string | null;
  is_current_role?: boolean | number | null;
}

function computeMergedExperienceYears(rows: ExplainWorkRow[]): number {
  const nowMs = Date.now();
  const intervals: [number, number][] = [];

  for (const row of rows) {
    if (!row.start_date) continue;
    const startMs = Date.parse(row.start_date);
    if (!Number.isFinite(startMs) || startMs > nowMs) continue;

    const isCurrent = row.is_current_role === true || row.is_current_role === 1;
    const rawEndMs = isCurrent || !row.end_date ? nowMs : Date.parse(row.end_date);
    const endMs = Number.isFinite(rawEndMs) ? Math.min(rawEndMs, nowMs) : nowMs;
    if (endMs <= startMs) continue;
    intervals.push([startMs, endMs]);
  }

  if (intervals.length === 0) return 0;

  intervals.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [intervals[0]];
  for (let i = 1; i < intervals.length; i++) {
    const [start, end] = intervals[i];
    const last = merged[merged.length - 1];
    if (start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  const totalMs = merged.reduce((sum, [s, e]) => sum + (e - s), 0);
  const years = Math.round((totalMs / (1000 * 60 * 60 * 24 * 365.25)) * 10) / 10;
  return Math.min(50, Math.max(0, years));
}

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
    const { isVerified, verification_status, companyId } =
      await checkCompanyVerificationStatus(userId);
    if (!isVerified) {
      return NextResponse.json(
        { error: `Restricted: Company status is ${verification_status}.` },
        { status: 403 }
      );
    }

    const body = (await req.json().catch(() => null)) as {
      keyword?: unknown;
      candidateId?: unknown;
      candidate?: { id?: unknown } | null;
    } | null;

    const candidateId = toId(body?.candidateId ?? body?.candidate?.id);
    if (candidateId === null) {
      return NextResponse.json({ error: "Valid candidateId is required." }, { status: 400 });
    }

    if (await restricted("PROFILE", candidateId)) {
      return NextResponse.json({ error: "Profile unavailable." }, { status: 404 });
    }
    const sanitizedKeyword =
      typeof body?.keyword === "string" ? body.keyword.trim().slice(0, 120) : "";

    // Always verify profile visibility server-side before reading cache or
    // invoking Gemini, so private profiles and fabricated client payloads are
    // never evaluated or cached.
    const profileRows = await directusItems<ExplainProfileRow>("vs_job_seeker_profile", {
      query:
        `filter[user_id][_eq]=${candidateId}` +
        `&filter[profile_visibility][_in]=Public,Recruiters Only` +
        `&fields=profile_id,user_id,profile_headline,professional_summary,profile_visibility&limit=1`,
    });
    const profile = profileRows[0];
    if (!profile) {
      return NextResponse.json(
        { error: "Candidate profile not found or not visible." },
        { status: 404 }
      );
    }

    const cacheLookupKey = sanitizedKeyword || "__suitability__";
    const cachedExplanation = getCachedExplanation(profile.user_id, cacheLookupKey);
    if (cachedExplanation) {
      return NextResponse.json({
        explanation: cachedExplanation,
        cached: true,
        type: sanitizedKeyword ? "match" : "suitability",
      });
    }

    const [skillRows, workRows] = await Promise.all([
      directusItems<ExplainSkillRow>("vs_user_skills_map", {
        query: `filter[user_id][_eq]=${candidateId}&fields=skill_id.skill_name&limit=30`,
      }),
      directusItems<ExplainWorkRow>("vs_work_experience", {
        query: `filter[user_id][_eq]=${candidateId}&fields=start_date,end_date,is_current_role&limit=50`,
      }),
    ]);

    const skills = skillRows
      .map((row) => String(row.skill_id?.skill_name ?? "").trim().slice(0, 50))
      .filter(Boolean)
      .slice(0, 20);

    // Anonymize candidate identity before sending profile evidence to Gemini.
    const verifiedCandidate: ExplainCandidate = {
      name: "Candidate",
      title: profile.profile_headline ? String(profile.profile_headline).trim().slice(0, 100) : null,
      summary: profile.professional_summary
        ? String(profile.professional_summary).trim().slice(0, 500)
        : null,
      skills,
      experience_years: computeMergedExperienceYears(workRows),
    };

    let explanation: string | null = null;
    if (sanitizedKeyword) {
      explanation = await generateMatchExplanation(sanitizedKeyword, verifiedCandidate, {
        userId: userId ?? undefined,
        companyId: companyId ?? undefined,
      });
    } else {
      explanation = await generateCandidateSuitability(verifiedCandidate, {
        userId: userId ?? undefined,
        companyId: companyId ?? undefined,
      });
    }

    if (explanation) {
      setCachedExplanation(profile.user_id, cacheLookupKey, explanation);
    }

    return NextResponse.json({
      explanation,
      type: sanitizedKeyword ? "match" : "suitability",
    });
  } catch (err: unknown) {
    console.error("[talent-search/explain POST] Error:", err);
    return NextResponse.json({ explanation: null }, { status: 500 });
  }
}
