// src/app/api/vos-admin/landing-content/jobs/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { directusSettled } from "@/lib/server/directus";
import { TtlLruCache } from "@/lib/server/ttl-lru-cache";
import { safeErrorMessage } from "@/lib/api-error";
import { formatJobType } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export interface AdminEligibleJob {
  jobId: number;
  jobTitle: string;
  companyId: number;
  companyName: string;
  jobType: string;
  workArrangement: string | null;
  location: string;
  salary: string;
  posted: string;
  createdAt: string;
}

const eligibleJobsCache = new TtlLruCache<AdminEligibleJob[]>({
  maxEntries: 4,
  defaultTtlMs: 30_000,
});

interface RawJobRow {
  job_id: number;
  company_id: number | null;
  job_title: string;
  job_type?: string | null;
  work_arrangement?: string | null;
  job_location?: string | null;
  salary_min?: number | null;
  salary_max?: number | null;
  salary_negotiable?: boolean | number | null;
  currency?: string | null;
  created_at?: string | null;
}

interface RawCompanyRow {
  company_id: number;
  company_name: string;
}

function formatSalary(job: RawJobRow): string {
  const curr = job.currency === "PHP" || !job.currency ? "₱" : `${job.currency} `;
  const min = job.salary_min ? Number(job.salary_min) : 0;
  const max = job.salary_max ? Number(job.salary_max) : 0;
  if (min > 0 && max > 0) {
    return `${curr}${min.toLocaleString()} - ${curr}${max.toLocaleString()}`;
  }
  if (min > 0) return `From ${curr}${min.toLocaleString()}`;
  if (max > 0) return `Up to ${curr}${max.toLocaleString()}`;
  return "Negotiable";
}

function formatRelativeAge(dateStr?: string | null): string {
  if (!dateStr) return "Recently";
  const ms = Date.parse(dateStr);
  if (Number.isNaN(ms)) return "Recently";
  const diffHours = Math.max(0, Math.floor((Date.now() - ms) / (1000 * 60 * 60)));
  if (diffHours < 1) return "Just now";
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get("refresh") === "1") {
      eligibleJobsCache.clear();
    }

    const jobs = await eligibleJobsCache.getOrLoad("verified-active-jobs", async () => {
      const [jobsRes, companiesRes] = await Promise.all([
        directusSettled<{ data?: RawJobRow[] }>("/items/vs_job_posting", {
          query:
            "filter[status][_eq]=ACTIVE&sort[]=-created_at" +
            "&fields=job_id,company_id,job_title,job_type,work_arrangement,job_location,salary_min,salary_max,salary_negotiable,currency,created_at" +
            "&limit=200",
        }),
        directusSettled<{ data?: RawCompanyRow[] }>("/items/vs_company", {
          query:
            "filter[verification_status][_eq]=VERIFIED&filter[is_public][_eq]=1&filter[is_active][_eq]=1" +
            "&fields=company_id,company_name&limit=500",
        }),
      ]);

      if (!jobsRes.ok) {
        throw new Error(jobsRes.error || "Failed to load active jobs.");
      }

      const verifiedCompanyNames = new Map<number, string>();
      const companies =
        companiesRes.ok && Array.isArray(companiesRes.data?.data) ? companiesRes.data.data : [];
      for (const c of companies) {
        verifiedCompanyNames.set(Number(c.company_id), String(c.company_name || "Verified Employer"));
      }

      const rawJobs = Array.isArray(jobsRes.data?.data) ? jobsRes.data.data : [];
      const seen = new Set<number>();
      const result: AdminEligibleJob[] = [];

      for (const job of rawJobs) {
        const jobId = Number(job.job_id);
        const companyId = Number(job.company_id);
        if (!jobId || seen.has(jobId) || !verifiedCompanyNames.has(companyId)) continue;
        seen.add(jobId);

        result.push({
          jobId,
          jobTitle: String(job.job_title || ""),
          companyId,
          companyName: verifiedCompanyNames.get(companyId)!,
          jobType: formatJobType(job.job_type ?? null),
          workArrangement: job.work_arrangement ? String(job.work_arrangement) : null,
          location: String(job.job_location || "Philippines"),
          salary: formatSalary(job),
          posted: formatRelativeAge(job.created_at),
          createdAt: String(job.created_at || ""),
        });
      }

      return result;
    });

    return NextResponse.json({ ok: true, jobs });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/jobs GET] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to load verified active jobs.") },
      { status: 500 }
    );
  }
}
