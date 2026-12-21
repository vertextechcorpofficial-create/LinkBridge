// src/app/api/freelancer/jobs/route.ts
import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest, isAdministratorSession } from "@/lib/authenticated-session";
import { safeErrorMessage } from "@/lib/api-error";
import {
  DEFAULT_DISTANCE,
  matchesJobDistance,
  parseDistanceFilter,
} from "@/modules/shared/distance/job-distance";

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

// ─────────────────────────────────────────────────────────────────────────────
// Helpers — fetch relation data in batches
// ─────────────────────────────────────────────────────────────────────────────

async function getJobSkills(
  jobIds: number[]
): Promise<Record<number, { id: number; skill_name: string }[]>> {
  const result: Record<number, { id: number; skill_name: string }[]> = {};
  jobIds.forEach((id) => { result[id] = []; });
  if (jobIds.length === 0) return result;

  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_skills_map?filter[job_id][_in]=${jobIds.join(",")}&fields=job_id,skill_id,skill_id.id,skill_id.skill_name&limit=1000`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return result;
    const json = await res.json();
    const maps: { job_id: number; skill_id: number | { id: number; skill_name?: string } }[] = json.data ?? [];
    maps.forEach((m) => {
      const jobId = m.job_id;
      if (!result[jobId]) result[jobId] = [];
      if (m.skill_id && typeof m.skill_id === "object") {
        result[jobId].push({ id: m.skill_id.id, skill_name: m.skill_id.skill_name ?? "" });
      }
    });
  } catch (err) {
    console.error("Error fetching job skills:", err);
  }
  return result;
}

async function getJobBenefits(jobIds: number[]): Promise<Record<number, string[]>> {
  const result: Record<number, string[]> = {};
  jobIds.forEach((id) => { result[id] = []; });
  if (jobIds.length === 0) return result;

  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_benefits_map?filter[job_id][_in]=${jobIds.join(",")}&fields=job_id,benefit_id,benefit_id.id,benefit_id.benefit_name&limit=1000`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return result;
    const json = await res.json();
    const maps: { job_id: number; benefit_id: number | { id: number; benefit_name?: string } }[] = json.data ?? [];
    maps.forEach((m) => {
      if (!result[m.job_id]) result[m.job_id] = [];
      if (m.benefit_id && typeof m.benefit_id === "object" && m.benefit_id.benefit_name) {
        result[m.job_id].push(m.benefit_id.benefit_name);
      }
    });
  } catch (err) {
    console.error("Error fetching job benefits:", err);
  }
  return result;
}

async function getJobScreeningQuestions(
  jobIds: number[]
): Promise<Record<number, { question_id: number; question_text: string }[]>> {
  const result: Record<number, { question_id: number; question_text: string }[]> = {};
  jobIds.forEach((id) => { result[id] = []; });
  if (jobIds.length === 0) return result;

  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_job_screening_question?filter[job_id][_in]=${jobIds.join(",")}&fields=question_id,job_id,question_text&limit=500`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return result;
    const json = await res.json();
    const questions: { question_id: number; job_id: number; question_text: string }[] = json.data ?? [];
    questions.forEach((q) => {
      if (!result[q.job_id]) result[q.job_id] = [];
      result[q.job_id].push({ question_id: q.question_id, question_text: q.question_text });
    });
  } catch (err) {
    console.error("Error fetching screening questions:", err);
  }
  return result;
}

interface CompanyEnriched {
  code: string | null;
  name: string;
  logo: string | null;
  cover: string | null;
  email: string | null;
  contact: string | null;
  address: string | null;
  city: string | null;
  province: string | null;
  facebook: string | null;
  linkedin: string | null;
  instagram: string | null;
  x: string | null;
  youtube: string | null;
  verification_status: string | null;
}

async function getCompanyNames(companyIds: number[]): Promise<Record<number, CompanyEnriched>> {
  const result: Record<number, CompanyEnriched> = {};
  if (companyIds.length === 0) return result;

  const companyFields = [
    "company_id", "company_code", "company_name", "company_logo", "company_cover",
    "company_email", "company_contact", "company_address", "company_city", "company_province",
    "company_facebook", "company_linkedin", "company_instagram", "company_x", "company_youtube",
    "verification_status"
  ].join(",");

  try {
    const chunkSize = 200;
    for (let i = 0; i < companyIds.length; i += chunkSize) {
      const batch = companyIds.slice(i, i + chunkSize);
      const res = await fetch(
        `${DIRECTUS_BASE}/items/vs_company?filter[company_id][_in]=${batch.join(",")}&fields=${companyFields}&limit=${batch.length}`,
        { headers: getHeaders(), cache: "no-store" }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const companies: {
        company_id: number;
        company_code?: string | null;
        company_name: string;
        company_logo?: string | null;
        company_cover?: string | null;
        company_email?: string | null;
        company_contact?: string | null;
        company_address?: string | null;
        company_city?: string | null;
        company_province?: string | null;
        company_facebook?: string | null;
        company_linkedin?: string | null;
        company_instagram?: string | null;
        company_x?: string | null;
        company_youtube?: string | null;
        verification_status?: string | null;
      }[] = json.data ?? [];
      companies.forEach((c) => {
        result[c.company_id] = {
          code: c.company_code ?? null,
          name: c.company_name,
          logo: c.company_logo ?? null,
          cover: c.company_cover ?? null,
          email: c.company_email ?? null,
          contact: c.company_contact ?? null,
          address: c.company_address ?? null,
          city: c.company_city ?? null,
          province: c.company_province ?? null,
          facebook: c.company_facebook ?? null,
          linkedin: c.company_linkedin ?? null,
          instagram: c.company_instagram ?? null,
          x: c.company_x ?? null,
          youtube: c.company_youtube ?? null,
          verification_status: c.verification_status ?? null,
        };
      });
    }
  } catch (err) {
    console.error("Error fetching companies:", err);
  }
  return result;
}

async function getCompanyRatings(companyIds: number[]): Promise<Record<number, number | null>> {
  const result: Record<number, number | null> = {};
  companyIds.forEach((id) => { result[id] = null; });
  if (companyIds.length === 0) return result;

  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_company_review?filter[company_id][_in]=${companyIds.join(",")}&filter[status][_eq]=PUBLISHED&fields=company_id,overall_rating&limit=1000`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return result;
    const json = await res.json();
    const rows: { company_id: number; overall_rating?: number | string | null }[] = json.data ?? [];
    const totals: Record<number, { sum: number; count: number }> = {};

    rows.forEach((row) => {
      const rating = Number(row.overall_rating);
      if (!row.company_id || !Number.isFinite(rating) || rating <= 0) return;
      if (!totals[row.company_id]) totals[row.company_id] = { sum: 0, count: 0 };
      totals[row.company_id].sum += rating;
      totals[row.company_id].count += 1;
    });

    Object.entries(totals).forEach(([cid, { sum, count }]) => {
      result[Number(cid)] = count > 0 ? Number((sum / count).toFixed(1)) : null;
    });
  } catch (err) {
    console.error("Error fetching company ratings:", err);
  }
  return result;
}

async function getUserSkills(userId: number): Promise<string[]> {
  try {
    const res = await fetch(
      `${DIRECTUS_BASE}/items/vs_user_skills_map?filter[user_id][_eq]=${userId}&fields=skill_id.skill_name&limit=200`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!res.ok) return [];
    const json = await res.json();
    const rows: { skill_id?: { skill_name?: string } | null }[] = json.data ?? [];
    const seen = new Set<string>();
    const skills: string[] = [];
    rows.forEach((r) => {
      const name = r.skill_id?.skill_name?.trim();
      if (!name) return;
      const key = name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        skills.push(name);
      }
    });
    return skills;
  } catch (err) {
    console.error("Error fetching user skills:", err);
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GET — Public listing of ACTIVE jobs for freelancer job browse
// ─────────────────────────────────────────────────────────────────────────────
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const jobIdParam = searchParams.get("job_id");
    const requestedJobId =
      jobIdParam && /^\d+$/.test(jobIdParam) && Number(jobIdParam) > 0
        ? Number(jobIdParam)
        : null;
    const limit = requestedJobId ? 1 : Math.max(1, Math.min(100, Number(searchParams.get("limit")) || 24));
    const offset = requestedJobId ? 0 : Math.max(0, Number(searchParams.get("offset")) || 0);
    const search = searchParams.get("search")?.trim() || "";
    const jobTypeParam = searchParams.get("job_types") || searchParams.get("job_type");
    const workArrangementParam = searchParams.get("work_arrangements") || searchParams.get("work_arrangement");
    const experienceLevelParam = searchParams.get("experience_levels") || searchParams.get("experience_level");
    const datePostedParam = searchParams.get("date_posted");
    const distance = requestedJobId ? DEFAULT_DISTANCE : parseDistanceFilter(searchParams);
    const hasDistanceFilter = distance.range !== "any";

    const session = await authenticateRequest(req);
    const userId = session?.userId ? Number(session.userId) : null;

    const andConditions: Record<string, unknown>[] = [];
    if (requestedJobId) {
      const isAdmin = Boolean(session && isAdministratorSession(session));
      andConditions.push({ job_id: { _eq: requestedJobId } });
      if (!isAdmin) {
        andConditions.push({ status: { _eq: "ACTIVE" } });
      }
    } else {
      andConditions.push({ status: { _eq: "ACTIVE" } });
    }

    if (jobTypeParam && jobTypeParam !== "ALL") {
      const types = jobTypeParam.split(",").map((t) => t.trim()).filter(Boolean);
      if (types.length === 1) {
        andConditions.push({ job_type: { _eq: types[0] } });
      } else if (types.length > 1) {
        andConditions.push({ job_type: { _in: types } });
      }
    }
    if (workArrangementParam && workArrangementParam !== "ALL") {
      const arrangements = workArrangementParam.split(",").map((a) => a.trim()).filter(Boolean);
      if (arrangements.length === 1) {
        andConditions.push({ work_arrangement: { _eq: arrangements[0] } });
      } else if (arrangements.length > 1) {
        andConditions.push({ work_arrangement: { _in: arrangements } });
      }
    }
    if (experienceLevelParam && experienceLevelParam !== "ALL") {
      const levels = experienceLevelParam.split(",").map((l) => l.trim()).filter(Boolean);
      if (levels.length === 1) {
        andConditions.push({ experience_level: { _eq: levels[0] } });
      } else if (levels.length > 1) {
        andConditions.push({ experience_level: { _in: levels } });
      }
    }
    if (datePostedParam && datePostedParam !== "ALL") {
      let cutoffMs = 0;
      if (datePostedParam === "24h") cutoffMs = 24 * 60 * 60 * 1000;
      else if (datePostedParam === "7d") cutoffMs = 7 * 24 * 60 * 60 * 1000;
      else if (datePostedParam === "30d") cutoffMs = 30 * 24 * 60 * 60 * 1000;

      if (cutoffMs > 0) {
        const cutoffDate = new Date(Date.now() - cutoffMs).toISOString();
        andConditions.push({ created_at: { _gte: cutoffDate } });
      }
    }
    if (search) {
      andConditions.push({
        _or: [
          { job_title: { _icontains: search } },
          { job_location: { _icontains: search } },
          { job_category: { _icontains: search } },
          { job_description: { _icontains: search } },
        ],
      });
    }

    const filterJson = JSON.stringify({ _and: andConditions });

    const fields = [
      "job_id", "company_id", "job_title", "job_category", "job_type",
      "work_arrangement", "job_location", "job_department", "number_of_openings",
      "job_description", "job_responsibilities", "job_qualifications",
      "salary_type", "salary_min", "salary_max", "salary_negotiable", "currency",
      "experience_level", "education", "status", "created_at",
    ].join(",");

    const DISTANCE_SCAN_LIMIT = 500;
    const hasCustomFilters = andConditions.length > 1 || hasDistanceFilter;
    const queryLimit = hasDistanceFilter ? DISTANCE_SCAN_LIMIT : limit;
    const queryOffset = hasDistanceFilter ? 0 : offset;
    const directusUrl = `${DIRECTUS_BASE}/items/vs_job_posting?filter=${encodeURIComponent(filterJson)}&sort[]=-created_at&fields=${fields}&limit=${queryLimit}&offset=${queryOffset}&meta=*`;
    const activeTotalFilter = JSON.stringify({ status: { _eq: "ACTIVE" } });
    const activeTotalUrl = `${DIRECTUS_BASE}/items/vs_job_posting?filter=${encodeURIComponent(activeTotalFilter)}&limit=0&meta=filter_count`;

    const [jobsRes, activeTotalRes] = await Promise.all([
      fetch(directusUrl, { headers: getHeaders(), cache: "no-store" }),
      hasCustomFilters ? fetch(activeTotalUrl, { headers: getHeaders(), cache: "no-store" }) : Promise.resolve(null),
    ]);

    if (!jobsRes.ok) {
      const err = await jobsRes.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.errors?.[0]?.message ?? "Failed to load jobs." },
        { status: jobsRes.status }
      );
    }

    const jobsJson = await jobsRes.json();
    const rawJobs: Record<string, unknown>[] = jobsJson.data ?? [];
    
    const directusFilterCount = typeof jobsJson.meta?.filter_count === "number" ? jobsJson.meta.filter_count : null;
    let totalActiveCount = directusFilterCount ?? 0;

    if (hasCustomFilters && activeTotalRes && activeTotalRes.ok) {
      const activeTotalJson = await activeTotalRes.json().catch(() => ({}));
      if (typeof activeTotalJson.meta?.filter_count === "number") {
        totalActiveCount = activeTotalJson.meta.filter_count;
      }
    } else if (!hasCustomFilters && directusFilterCount !== null) {
      totalActiveCount = directusFilterCount;
    }

    const hasMore = directusFilterCount !== null
      ? offset + rawJobs.length < directusFilterCount
      : rawJobs.length === limit;

    const filterCount = directusFilterCount ?? (hasMore ? offset + rawJobs.length + 1 : offset + rawJobs.length);
    const totalCount = totalActiveCount;

    let targetRawJobs = rawJobs;
    let finalFilterCount = filterCount;
    let finalHasMore = hasMore;
    let preloadedCompaniesMap: Record<number, CompanyEnriched> | null = null;

    if (hasDistanceFilter) {
      if (rawJobs.length === 0) {
        targetRawJobs = [];
        finalFilterCount = 0;
        finalHasMore = false;
      } else {
        const allCompanyIds = [...new Set(rawJobs.map((j) => j.company_id as number).filter(Boolean))];
        preloadedCompaniesMap = await getCompanyNames(allCompanyIds);

        const matchedJobs = rawJobs.filter((j) => {
          const company = preloadedCompaniesMap![j.company_id as number];
          return matchesJobDistance(
            distance,
            typeof j.job_location === "string" ? j.job_location : null,
            company?.city ?? null,
            company?.province ?? null
          );
        });

        finalFilterCount = matchedJobs.length;
        targetRawJobs = matchedJobs.slice(offset, offset + limit);
        finalHasMore = offset + targetRawJobs.length < finalFilterCount;
      }
    }

    if (targetRawJobs.length === 0) {
      return NextResponse.json({
        jobs: [],
        total: totalCount,
        filterCount: finalFilterCount,
        hasMore: false,
        suggestions: [],
      });
    }

    const jobIds = targetRawJobs.map((j) => j.job_id as number);
    const companyIds = [...new Set(targetRawJobs.map((j) => j.company_id as number).filter(Boolean))];

    const [skillsMap, benefitsMap, questionsMap, companiesMap, ratingsMap, userSkills] = await Promise.all([
      getJobSkills(jobIds),
      getJobBenefits(jobIds),
      getJobScreeningQuestions(jobIds),
      preloadedCompaniesMap ? Promise.resolve(preloadedCompaniesMap) : getCompanyNames(companyIds),
      getCompanyRatings(companyIds),
      userId ? getUserSkills(userId) : Promise.resolve([]),
    ]);

    const normalizedUserSkills = new Set(userSkills.map((s) => s.trim().toLowerCase()));

    let suggestions: string[] = [];
    if (userSkills.length > 0) {
      suggestions = userSkills.slice(0, 3);
    } else {
      const freq = new Map<string, { label: string; count: number }>();
      Object.values(skillsMap).forEach((skillList) => {
        skillList.forEach((s) => {
          const label = s.skill_name?.trim();
          if (!label) return;
          const key = label.toLowerCase();
          const current = freq.get(key);
          if (current) {
            current.count += 1;
          } else {
            freq.set(key, { label, count: 1 });
          }
        });
      });
      suggestions = [...freq.values()]
        .sort((a, b) => b.count - a.count)
        .slice(0, 3)
        .map((item) => item.label);
    }

    const jobs = targetRawJobs.map((j) => {
      const jobId = j.job_id as number;
      const companyId = j.company_id as number;
      const jobSkills = skillsMap[jobId] ?? [];
      const company = companiesMap[companyId] ?? {
        code: null,
        name: null,
        logo: null,
        cover: null,
        email: null,
        contact: null,
        address: null,
        city: null,
        province: null,
        facebook: null,
        linkedin: null,
        instagram: null,
        x: null,
        youtube: null,
        verification_status: null,
      };

      let matchPercentage: number | null = null;
      if (userId && normalizedUserSkills.size > 0 && jobSkills.length > 0) {
        let matchedCount = 0;
        jobSkills.forEach((s) => {
          if (normalizedUserSkills.has(s.skill_name.trim().toLowerCase())) {
            matchedCount += 1;
          }
        });
        matchPercentage = Math.max(0, Math.min(100, Math.round((matchedCount / jobSkills.length) * 100)));
      }

      return {
        ...j,
        company_code: company.code,
        company_name: company.name,
        company_logo: company.logo,
        company_cover: company.cover,
        company_email: company.email,
        company_contact: company.contact,
        company_address: company.address,
        company_city: company.city,
        company_province: company.province,
        company_facebook: company.facebook,
        company_linkedin: company.linkedin,
        company_instagram: company.instagram,
        company_x: company.x,
        company_youtube: company.youtube,
        skills: jobSkills,
        benefits: benefitsMap[jobId] ?? [],
        screening_questions: questionsMap[jobId] ?? [],
        match_percentage: matchPercentage,
        client: {
          is_verified: company.verification_status === "VERIFIED",
          rating: ratingsMap[companyId] ?? null,
        },
      };
    });

    return NextResponse.json({
      jobs,
      total: totalCount,
      filterCount: finalFilterCount,
      hasMore: finalHasMore,
      suggestions,
    });
  } catch (err: unknown) {
    console.error("GET /api/freelancer/jobs error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Internal server error") },
      { status: 500 }
    );
  }
}
