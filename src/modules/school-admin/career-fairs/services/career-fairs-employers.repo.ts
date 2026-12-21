// src/modules/school-admin/career-fairs/services/career-fairs-employers.repo.ts
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";

export interface RawCompanySummary {
  company_id: number;
  company_name: string;
  company_code: string;
  company_logo: string | null;
  company_city: string | null;
  company_province: string | null;
  company_email: string;
  verification_status: string;
  is_active: number | boolean;
  created_by_user_id: number | null;
}

export interface CompanyActiveJobsSummary {
  count: number;
  sampleTitles: string[];
}

function normalizeCompanyLogoUrl(rawLogo: unknown): string | null {
  if (!rawLogo || typeof rawLogo !== "string" || !rawLogo.trim()) return null;
  const trimmed = rawLogo.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return `/assets/${encodeURIComponent(trimmed)}`;
}

function mapRawCompany(row: Record<string, unknown>): RawCompanySummary {
  const creator = Number(row.created_by_user_id);
  return {
    company_id: Number(row.company_id),
    company_name: String(row.company_name ?? ""),
    company_code: String(row.company_code ?? ""),
    company_logo: normalizeCompanyLogoUrl(row.company_logo),
    company_city: typeof row.company_city === "string" ? row.company_city : null,
    company_province: typeof row.company_province === "string" ? row.company_province : null,
    company_email: String(row.company_email ?? ""),
    verification_status: String(row.verification_status ?? "DRAFT"),
    is_active: row.is_active === 1 || row.is_active === true,
    created_by_user_id: Number.isSafeInteger(creator) && creator > 0 ? creator : null,
  };
}

/**
 * Fetches verified, active partner companies matching an optional search query.
 */
export async function fetchVerifiedActiveCompaniesRepo(
  search?: string
): Promise<RawCompanySummary[]> {
  let query =
    "filter[verification_status][_eq]=VERIFIED&filter[is_active][_eq]=1&sort[]=company_name" +
    "&fields=company_id,company_name,company_code,company_logo,company_city,company_province,company_email,verification_status,is_active,created_by_user_id&limit=300";

  if (search && search.trim()) {
    const q = encodeURIComponent(search.trim());
    query +=
      `&filter[_or][0][company_name][_icontains]=${q}` +
      `&filter[_or][1][company_city][_icontains]=${q}` +
      `&filter[_or][2][company_province][_icontains]=${q}` +
      `&filter[_or][3][company_code][_icontains]=${q}`;
  }

  const rows = await directusItems<Record<string, unknown>>("vs_company", { query });
  return rows.map(mapRawCompany);
}

/**
 * Fetches company metadata by explicit ID list (used to enrich booth tables & re-verify gates).
 */
export async function fetchCompaniesByIdsRepo(
  companyIds: readonly number[]
): Promise<Map<number, RawCompanySummary>> {
  const map = new Map<number, RawCompanySummary>();
  if (companyIds.length === 0) return map;

  const rows = await directusItemsWhereIn<Record<string, unknown>>(
    "vs_company",
    "company_id",
    companyIds,
    "company_id,company_name,company_code,company_logo,company_city,company_province,company_email,verification_status,is_active,created_by_user_id"
  );

  for (const row of rows) {
    const mapped = mapRawCompany(row);
    if (Number.isSafeInteger(mapped.company_id) && mapped.company_id > 0) {
      map.set(mapped.company_id, mapped);
    }
  }
  return map;
}

/**
 * Counts `ACTIVE` job postings (`vs_job_posting.status = 'ACTIVE'`) per company ID
 * and collects up to 3 sample active job titles.
 */
export async function fetchActiveJobsSummaryByCompanyIdsRepo(
  companyIds: readonly number[]
): Promise<Map<number, CompanyActiveJobsSummary>> {
  const summaryMap = new Map<number, CompanyActiveJobsSummary>();
  if (companyIds.length === 0) return summaryMap;

  const rows = await directusItemsWhereIn<Record<string, unknown>>(
    "vs_job_posting",
    "company_id",
    companyIds,
    "job_id,company_id,job_title,status",
    { extra: "filter[status][_eq]=ACTIVE&sort[]=-created_at" }
  );

  for (const row of rows) {
    if (String(row.status ?? "").toUpperCase() !== "ACTIVE") continue;
    const rawComp =
      typeof row.company_id === "object" && row.company_id !== null
        ? (row.company_id as Record<string, unknown>).company_id
        : row.company_id;
    const cid = Number(rawComp);
    if (!Number.isSafeInteger(cid) || cid <= 0) continue;

    const current = summaryMap.get(cid) ?? { count: 0, sampleTitles: [] };
    current.count += 1;
    const title = String(row.job_title ?? "").trim();
    if (title && current.sampleTitles.length < 3) {
      current.sampleTitles.push(title);
    }
    summaryMap.set(cid, current);
  }

  return summaryMap;
}

/**
 * Fetches `vs_company_user` membership rows for a list of companies to resolve primary notification contacts.
 */
export async function fetchCompanyUsersByCompanyIdsRepo(
  companyIds: readonly number[]
): Promise<Map<number, Array<Record<string, unknown>>>> {
  const map = new Map<number, Array<Record<string, unknown>>>();
  if (companyIds.length === 0) return map;

  const rows = await directusItemsWhereIn<Record<string, unknown>>(
    "vs_company_user",
    "company_id",
    companyIds,
    "company_user_id,company_id,user_id,company_user_role,is_primary_contact,status"
  );

  for (const row of rows) {
    const cid = Number(row.company_id);
    if (!Number.isSafeInteger(cid) || cid <= 0) continue;
    const list = map.get(cid) ?? [];
    list.push(row);
    map.set(cid, list);
  }

  return map;
}
