// src/app/api/vos-admin/landing-content/companies/route.ts
import { NextRequest, NextResponse } from "next/server";
import { requireAdministrator } from "@/lib/authenticated-session";
import { directusSettled } from "@/lib/server/directus";
import { TtlLruCache } from "@/lib/server/ttl-lru-cache";
import { safeErrorMessage } from "@/lib/api-error";
import { formatAssetUrl } from "@/lib/utils";
import type { TrustedCompany } from "@/modules/public/company-profile/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const eligibleCompaniesCache = new TtlLruCache<TrustedCompany[]>({
  maxEntries: 4,
  defaultTtlMs: 30_000,
});

interface RawCompanyRow {
  company_id: number;
  company_code: string;
  company_name: string;
  company_logo?: string | null;
  industry_id?: { industry_name?: string | null } | null;
  verification_status?: string | null;
}

interface RawJobRow {
  company_id?: number | null;
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdministrator(req);
    if (!auth) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const forceRefresh = searchParams.get("refresh") === "1";
    if (forceRefresh) {
      eligibleCompaniesCache.clear();
    }

    const companies = await eligibleCompaniesCache.getOrLoad("verified-public-active", async () => {
      const [compRes, jobsRes] = await Promise.all([
        directusSettled<{ data?: RawCompanyRow[] }>("/items/vs_company", {
          query:
            "filter[verification_status][_eq]=VERIFIED&filter[is_public][_eq]=1&filter[is_active][_eq]=1" +
            "&fields=company_id,company_code,company_name,company_logo,industry_id.industry_name,verification_status" +
            "&sort=company_name&limit=200",
        }),
        directusSettled<{ data?: RawJobRow[] }>("/items/vs_job_posting", {
          query: "filter[status][_eq]=ACTIVE&fields=company_id&limit=2000",
        }),
      ]);

      if (!compRes.ok) {
        throw new Error(compRes.error || "Failed to load verified companies.");
      }

      const jobCounts = new Map<number, number>();
      const jobs = jobsRes.ok && Array.isArray(jobsRes.data?.data) ? jobsRes.data.data : [];
      for (const job of jobs) {
        const cid = Number(job.company_id);
        if (cid > 0) {
          jobCounts.set(cid, (jobCounts.get(cid) ?? 0) + 1);
        }
      }

      const rawList = Array.isArray(compRes.data?.data) ? compRes.data.data : [];
      return rawList
        .map((c): TrustedCompany => ({
          companyId: Number(c.company_id),
          companyCode: String(c.company_code || ""),
          companyName: String(c.company_name || ""),
          companyLogo: formatAssetUrl(c.company_logo),
          industryName: c.industry_id?.industry_name || null,
          activeJobs: jobCounts.get(Number(c.company_id)) ?? 0,
          verified: c.verification_status === "VERIFIED",
        }))
        .sort((a, b) => b.activeJobs - a.activeJobs || a.companyName.localeCompare(b.companyName));
    });

    return NextResponse.json({ ok: true, companies });
  } catch (err: unknown) {
    console.error("[api/vos-admin/landing-content/companies GET] Error:", err);
    return NextResponse.json(
      { error: safeErrorMessage(err, "Failed to load verified companies.") },
      { status: 500 }
    );
  }
}
