// src/modules/vos-admin/career-fairs/services/admin-career-fairs.repo.ts
import {
  directusItem,
  directusItems,
  directusItemsWhereIn,
  directusRequest,
} from "@/lib/server/directus";
import type { AdminHostScopeFilter } from "../types/admin-career-fairs.types";

interface DirectusEnvelope<T> {
  data: T;
}

export interface RawCompanySummary {
  company_id: number;
  company_name: string;
  company_code: string;
  company_logo: string | null;
  company_city: string | null;
  company_province: string | null;
  company_email: string;
  verification_status: string;
  is_active: boolean;
  created_by_user_id: number | null;
}

export interface CompanyActiveJobsSummary {
  count: number;
  sampleTitles: string[];
}

function normalizeLogo(rawLogo: unknown): string | null {
  if (!rawLogo || typeof rawLogo !== "string" || !rawLogo.trim()) return null;
  const trimmed = rawLogo.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return `/assets/${encodeURIComponent(trimmed)}`;
}

function mapCompany(row: Record<string, unknown>): RawCompanySummary {
  const creator = Number(row.created_by_user_id);
  return {
    company_id: Number(row.company_id),
    company_name: String(row.company_name ?? ""),
    company_code: String(row.company_code ?? ""),
    company_logo: normalizeLogo(row.company_logo),
    company_city: typeof row.company_city === "string" ? row.company_city : null,
    company_province: typeof row.company_province === "string" ? row.company_province : null,
    company_email: String(row.company_email ?? ""),
    verification_status: String(row.verification_status ?? "DRAFT"),
    is_active: row.is_active === 1 || row.is_active === true,
    created_by_user_id: Number.isSafeInteger(creator) && creator > 0 ? creator : null,
  };
}

export async function fetchGeneralTimeZoneRepo(): Promise<string> {
  try {
    const rows = await directusItems<{ setting_value?: unknown }>("general_setting", {
      query: "filter[setting_key][_eq]=time_zone&fields=setting_value&limit=1",
    });
    const raw = rows[0]?.setting_value;
    if (typeof raw === "string" && raw.trim()) return raw.trim();
  } catch (err) {
    console.warn("[admin-career-fairs.repo] general_setting.time_zone fallback:", err);
  }
  return "Asia/Manila";
}

export async function fetchAllCareerFairEventsRepo(
  hostFilter: AdminHostScopeFilter = "ALL"
): Promise<Record<string, unknown>[]> {
  let query = "sort[]=-starts_at&sort[]=-event_id&fields=*&limit=300";
  if (hostFilter === "PLATFORM" || hostFilter === "SCHOOL") {
    query = `filter[host_type][_eq]=${hostFilter}&${query}`;
  }
  return directusItems<Record<string, unknown>>("vs_career_fair_event", { query });
}

export async function fetchCareerFairEventByIdRepo(
  eventId: number
): Promise<Record<string, unknown> | null> {
  return directusItem<Record<string, unknown>>("vs_career_fair_event", eventId, {
    query: "fields=*",
  });
}

export async function checkEventSlugExistsRepo(slug: string): Promise<boolean> {
  const rows = await directusItems<{ event_id: number }>("vs_career_fair_event", {
    query: `filter[slug][_eq]=${encodeURIComponent(slug)}&fields=event_id&limit=1`,
  });
  return rows.length > 0;
}

export async function createCareerFairEventRepo(
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    "/items/vs_career_fair_event",
    { method: "POST", body: payload }
  );
  return res.data;
}

export async function updateCareerFairEventRepo(
  eventId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    `/items/vs_career_fair_event/${eventId}`,
    { method: "PATCH", body: payload }
  );
  return res.data;
}

export async function fetchSchoolsByIdsRepo(
  schoolIds: readonly number[]
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (schoolIds.length === 0) return map;
  const rows = await directusItemsWhereIn<{ school_id: number; school_name: string }>(
    "vs_school",
    "school_id",
    schoolIds,
    "school_id,school_name"
  );
  for (const r of rows) {
    const id = Number(r.school_id);
    if (Number.isSafeInteger(id) && id > 0 && r.school_name) {
      map.set(id, String(r.school_name));
    }
  }
  return map;
}

export async function fetchSchoolAdminUserIdsBySchoolIdRepo(
  schoolId: number
): Promise<number[]> {
  const rows = await directusItems<{ user_id: number }>("vs_school_admin", {
    query: `filter[school_id][_eq]=${schoolId}&filter[is_active][_eq]=1&fields=user_id&limit=50`,
  });
  return Array.from(
    new Set(
      rows
        .map((r) => Number(r.user_id))
        .filter((uid) => Number.isSafeInteger(uid) && uid > 0)
    )
  );
}

export async function fetchBoothsByEventIdsRepo(
  eventIds: readonly number[]
): Promise<Array<Record<string, unknown>>> {
  if (eventIds.length === 0) return [];
  return directusItemsWhereIn<Record<string, unknown>>(
    "vs_career_fair_booth",
    "event_id",
    eventIds,
    "booth_id,event_id,company_id,booth_status"
  );
}

export async function fetchBoothsForEventRepo(
  eventId: number
): Promise<Array<Record<string, unknown>>> {
  return directusItems<Record<string, unknown>>("vs_career_fair_booth", {
    query: `filter[event_id][_eq]=${eventId}&sort[]=-created_at&sort[]=-booth_id&fields=*&limit=500`,
  });
}

export async function fetchBoothByIdRepo(
  boothId: number
): Promise<Record<string, unknown> | null> {
  return directusItem<Record<string, unknown>>("vs_career_fair_booth", boothId, {
    query: "fields=*",
  });
}

export async function updateBoothRepo(
  boothId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    `/items/vs_career_fair_booth/${boothId}`,
    { method: "PATCH", body: payload }
  );
  return res.data;
}

export async function fetchEmployerInvitesForEventRepo(
  eventId: number
): Promise<Array<Record<string, unknown>>> {
  return directusItems<Record<string, unknown>>("vs_career_fair_employer_invite", {
    query: `filter[event_id][_eq]=${eventId}&sort[]=-created_at&sort[]=-invite_id&fields=*&limit=500`,
  });
}

export async function fetchEmployerInviteByIdRepo(
  inviteId: number
): Promise<Record<string, unknown> | null> {
  return directusItem<Record<string, unknown>>(
    "vs_career_fair_employer_invite",
    inviteId,
    { query: "fields=*" }
  );
}

export async function insertEmployerInvitesRepo(
  payloads: Array<Record<string, unknown>>
): Promise<Array<Record<string, unknown>>> {
  if (payloads.length === 0) return [];
  const res = await directusRequest<
    DirectusEnvelope<Record<string, unknown> | Array<Record<string, unknown>>>
  >("/items/vs_career_fair_employer_invite", {
    method: "POST",
    body: payloads,
  });
  return Array.isArray(res.data) ? res.data : [res.data];
}

export async function updateEmployerInviteRepo(
  inviteId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    `/items/vs_career_fair_employer_invite/${inviteId}`,
    { method: "PATCH", body: payload }
  );
  return res.data;
}

export async function fetchRsvpsByEventIdsRepo(
  eventIds: readonly number[]
): Promise<Array<{ event_id: number; rsvp_status?: string | null; user_id?: number | null }>> {
  if (eventIds.length === 0) return [];
  return directusItemsWhereIn<{
    event_id: number;
    rsvp_status?: string | null;
    user_id?: number | null;
  }>("vs_career_fair_rsvp", "event_id", eventIds, "rsvp_id,event_id,user_id,rsvp_status");
}

export async function fetchRsvpsForEventRepo(
  eventId: number
): Promise<Array<{ rsvp_id: number; event_id: number; user_id: number | null; rsvp_status: string }>> {
  return directusItems<{
    rsvp_id: number;
    event_id: number;
    user_id: number | null;
    rsvp_status: string;
  }>("vs_career_fair_rsvp", {
    query: `filter[event_id][_eq]=${eventId}&fields=rsvp_id,event_id,user_id,rsvp_status&limit=-1`,
  });
}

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
  return rows.map(mapCompany);
}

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
    const mapped = mapCompany(row);
    if (Number.isSafeInteger(mapped.company_id) && mapped.company_id > 0) {
      map.set(mapped.company_id, mapped);
    }
  }
  return map;
}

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
