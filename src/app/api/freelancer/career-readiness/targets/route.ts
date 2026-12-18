import { NextRequest, NextResponse } from "next/server";
import { safeErrorMessage } from "@/lib/api-error";
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import { getOrLoadTaxonomy } from "@/modules/matching-engine/taxonomy/taxonomyCache";
import { getDailyAiQuotaRemaining } from "@/modules/freelancer/career-readiness/services/career-readiness-cache";
import { loadFreelancerReadinessContext } from "@/modules/freelancer/career-readiness/services/freelancer-readiness-loader";
import type {
  CanonicalRoleTarget,
  JobTarget,
  TargetsResponse,
} from "@/modules/freelancer/career-readiness/types/career-readiness.types";
import { requireFreelancerApiSession } from "../_auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RoleRow {
  role_id: number;
  role_name?: string | null;
  experience_level?: string | null;
  is_active?: boolean | number | null;
  category_id?: number | null;
}

interface CategoryRow {
  category_id: number;
  category_name?: string | null;
}

interface BookmarkRow {
  job_id?: number | null;
}

interface JobRow {
  job_id: number;
  job_title?: string | null;
  job_type?: string | null;
  work_arrangement?: string | null;
  job_location?: string | null;
  status?: string | null;
  company_id?: number | { company_id?: number; company_name?: string | null } | null;
}

interface CompanyRow {
  company_id: number;
  company_name?: string | null;
}

function isActiveFlag(val: unknown): boolean {
  if (val === undefined || val === null) return true;
  return val === true || val === 1 || val === "1" || val === "true";
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireFreelancerApiSession(req);
    if (!auth.ok) return auth.response;

    const { userId } = auth;

    const [context, rawRoles, categories, taxonomy, bookmarks, activeJobsRaw] = await Promise.all([
      loadFreelancerReadinessContext(userId),
      directusItems<RoleRow>("vs_role_title", {
        query: "fields=role_id,role_name,experience_level,is_active,category_id&limit=1000",
      }),
      directusItems<CategoryRow>("vs_role_category", {
        query: "fields=category_id,category_name&limit=200",
      }),
      getOrLoadTaxonomy().catch(() => null),
      directusItems<BookmarkRow>("vs_job_bookmark", {
        query: `filter[user_id][_eq]=${userId}&fields=job_id&sort[]=-bookmarked_at&limit=100`,
      }).catch(() => [] as BookmarkRow[]),
      directusItems<JobRow>("vs_job_posting", {
        query:
          "filter[status][_eq]=ACTIVE&fields=job_id,job_title,job_type,work_arrangement,job_location,status,company_id&sort[]=-job_id&limit=50",
      }).catch(() => [] as JobRow[]),
    ]);

    const categoryMap = new Map<number, string>();
    for (const c of categories) {
      if (c.category_id && c.category_name) {
        categoryMap.set(Number(c.category_id), c.category_name);
      }
    }

    const roleSkillCounts = new Map<number, number>();
    if (taxonomy) {
      for (const mapping of taxonomy.roleSkills) {
        const rId =
          typeof mapping.role_id === "object" ? Number(mapping.role_id?.role_id) : Number(mapping.role_id);
        if (Number.isSafeInteger(rId) && rId > 0) {
          roleSkillCounts.set(rId, (roleSkillCounts.get(rId) ?? 0) + 1);
        }
      }
    }

    const roles: CanonicalRoleTarget[] = rawRoles
      .filter((r) => r.role_id && r.role_name && isActiveFlag(r.is_active))
      .map((r) => {
        const roleId = Number(r.role_id);
        const catId = r.category_id ? Number(r.category_id) : null;
        return {
          role_id: roleId,
          role_name: String(r.role_name).trim(),
          category_id: catId,
          category_name: catId ? categoryMap.get(catId) ?? null : null,
          experience_level: r.experience_level ?? null,
          skill_count: roleSkillCounts.get(roleId) ?? 0,
        };
      })
      .sort((a, b) => a.role_name.localeCompare(b.role_name));

    const savedJobIds = Array.from(
      new Set(
        bookmarks
          .map((b) => Number(b.job_id))
          .filter((id) => Number.isSafeInteger(id) && id > 0)
      )
    );
    const savedJobIdSet = new Set(savedJobIds);

    const savedJobsRaw =
      savedJobIds.length > 0
        ? await directusItemsWhereIn<JobRow>(
            "vs_job_posting",
            "job_id",
            savedJobIds,
            "job_id,job_title,job_type,work_arrangement,job_location,status,company_id"
          ).catch(() => [] as JobRow[])
        : [];

    const allJobRows = [...savedJobsRaw, ...activeJobsRaw];
    const companyIds = Array.from(
      new Set(
        allJobRows
          .map((j) =>
            typeof j.company_id === "object" ? Number(j.company_id?.company_id) : Number(j.company_id)
          )
          .filter((id) => Number.isSafeInteger(id) && id > 0)
      )
    );

    const companies =
      companyIds.length > 0
        ? await directusItemsWhereIn<CompanyRow>(
            "vs_company",
            "company_id",
            companyIds,
            "company_id,company_name"
          ).catch(() => [] as CompanyRow[])
        : [];

    const companyMap = new Map<number, string>();
    for (const comp of companies) {
      if (comp.company_id && comp.company_name) {
        companyMap.set(Number(comp.company_id), comp.company_name);
      }
    }

    const toJobTarget = (row: JobRow, isSaved: boolean): JobTarget => {
      const compId =
        typeof row.company_id === "object" ? Number(row.company_id?.company_id) : Number(row.company_id);
      return {
        job_id: Number(row.job_id),
        job_title: String(row.job_title || "Untitled Job").trim(),
        company_name: (compId ? companyMap.get(compId) : null) ?? null,
        job_type: row.job_type ?? null,
        work_arrangement: row.work_arrangement ?? null,
        job_location: row.job_location ?? null,
        is_saved: isSaved,
      };
    };

    const savedJobs: JobTarget[] = savedJobsRaw
      .filter((j) => j.job_id && j.job_title)
      .map((j) => toJobTarget(j, true));

    const activeJobs: JobTarget[] = activeJobsRaw
      .filter((j) => j.job_id && j.job_title && !savedJobIdSet.has(Number(j.job_id)))
      .map((j) => toJobTarget(j, false));

    const locked = !context.primaryResume;
    const lockReason = locked
      ? context.hasAnyResume
        ? "No primary resume is currently selected. Set a primary resume in your profile to unlock Career Readiness."
        : "No resume uploaded yet. Upload your resume in your profile to unlock AI Career Readiness & Resume Gap Analysis."
      : null;

    const payload: TargetsResponse = {
      locked,
      lockReason,
      primaryResume: context.primaryResume,
      hasAnyResume: context.hasAnyResume,
      roles,
      savedJobs,
      activeJobs,
      quotaRemainingToday: getDailyAiQuotaRemaining(userId),
    };

    return NextResponse.json(payload);
  } catch (err: unknown) {
    console.error("GET /api/freelancer/career-readiness/targets error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to load Career Readiness targets.") },
      { status: 500 }
    );
  }
}
