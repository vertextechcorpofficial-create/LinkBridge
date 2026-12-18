// src/modules/freelancer/career-fairs/services/freelancer-career-fairs.repo.ts
import {
  directusItem,
  directusItems,
  directusItemsWhereIn,
  directusRequest,
} from "@/lib/server/directus";
import { APP_TIMEZONE } from "@/lib/datetime";

interface DirectusEnvelope<T> {
  data: T;
}

export interface RawEventRow {
  event_id: number;
  host_type: string;
  host_school_id: number | null;
  title: string;
  slug: string;
  description: string | null;
  access_scope: string;
  event_format: string | null;
  venue_address: string | null;
  meeting_url: string | null;
  external_registration_url: string | null;
  registration_opens_at: string;
  starts_at: string;
  ends_at: string;
  timezone: string | null;
  max_booths: number | null;
  max_attendees: number | null;
  event_status: string;
  cancel_reason: string | null;
}

export interface RawUserAffiliationRow {
  student_id: number;
  school_id: number;
}

export interface RawUserRsvpRow {
  rsvp_id: number;
  event_id: number;
  student_id: number | null;
  user_id: number | null;
  rsvp_status: string;
  invited_at: string | null;
  registered_at: string | null;
  first_checked_in_at: string | null;
}

export interface RawSchoolRow {
  school_id: number;
  school_name: string;
  city_municipality: string | null;
  province: string | null;
}

export interface RawBoothRow {
  booth_id: number;
  event_id: number;
  company_id: number;
  booth_title: string;
  booth_description: string | null;
  queue_mode: string;
  meeting_format: string;
  external_meeting_url: string | null;
  onsite_booth_location: string | null;
  booth_status: string;
}

export interface RawCompanyRow {
  company_id: number;
  company_name: string;
  company_logo: string | null;
  company_city: string | null;
  company_province: string | null;
  company_description: string | null;
  company_website: string | null;
  verification_status: string;
  is_active: boolean | number;
}

export interface RawJobPostingRow {
  job_id: number;
  company_id: number;
  job_title: string;
  job_type: string;
  work_arrangement: string;
  job_location: string;
  job_department: string | null;
  experience_level: string | null;
  number_of_openings: number;
  salary_type: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_negotiable: boolean | number;
  currency: string;
}

const EVENT_FIELDS =
  "event_id,host_type,host_school_id,title,slug,description,access_scope,event_format,venue_address,meeting_url,external_registration_url,registration_opens_at,starts_at,ends_at,timezone,max_booths,max_attendees,event_status,cancel_reason";

const RSVP_FIELDS =
  "rsvp_id,event_id,student_id,user_id,rsvp_status,invited_at,registered_at,first_checked_in_at";

const BOOTH_FIELDS =
  "booth_id,event_id,company_id,booth_title,booth_description,queue_mode,meeting_format,external_meeting_url,onsite_booth_location,booth_status";

export function normalizeAssetUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("/")
  ) {
    return trimmed;
  }
  return `/assets/${encodeURIComponent(trimmed)}`;
}

export async function fetchGeneralTimeZoneRepo(): Promise<string> {
  try {
    const rows = await directusItems<{ setting_value?: unknown }>("general_setting", {
      query: "filter[setting_key][_eq]=time_zone&fields=setting_value&limit=1",
    });
    const tz = rows[0]?.setting_value;
    if (typeof tz === "string" && tz.trim().length > 0) {
      return tz.trim();
    }
  } catch {
    // Fallback cleanly
  }
  return APP_TIMEZONE;
}

export async function fetchUserSchoolAffiliationsRepo(
  userId: number
): Promise<RawUserAffiliationRow[]> {
  return directusItems<RawUserAffiliationRow>("vs_school_student", {
    query: `filter[registered_user_id][_eq]=${userId}&fields=student_id,school_id&limit=-1`,
  });
}

export async function fetchUserRsvpsRepo(
  userId: number
): Promise<RawUserRsvpRow[]> {
  return directusItems<RawUserRsvpRow>("vs_career_fair_rsvp", {
    query: `filter[user_id][_eq]=${userId}&fields=${RSVP_FIELDS}&limit=-1`,
  });
}

export async function fetchRsvpForEventAndUserRepo(
  eventId: number,
  userId: number
): Promise<RawUserRsvpRow | null> {
  const rows = await directusItems<RawUserRsvpRow>("vs_career_fair_rsvp", {
    query: `filter[event_id][_eq]=${eventId}&filter[user_id][_eq]=${userId}&fields=${RSVP_FIELDS}&limit=1`,
  });
  return rows[0] ?? null;
}

export async function fetchPublicNonDraftEventsRepo(): Promise<RawEventRow[]> {
  return directusItems<RawEventRow>("vs_career_fair_event", {
    query:
      `filter[access_scope][_eq]=PUBLIC` +
      `&filter[event_status][_in]=PUBLISHED,REGISTRATION_OPEN,LIVE,COMPLETED` +
      `&sort=starts_at&limit=200&fields=${EVENT_FIELDS}`,
  });
}

export async function fetchSchoolExclusiveEventsRepo(
  schoolIds: number[]
): Promise<RawEventRow[]> {
  if (schoolIds.length === 0) return [];
  return directusItemsWhereIn<RawEventRow>(
    "vs_career_fair_event",
    "host_school_id",
    schoolIds,
    EVENT_FIELDS,
    {
      extra:
        "filter[access_scope][_eq]=INSTITUTION_EXCLUSIVE&filter[event_status][_in]=PUBLISHED,REGISTRATION_OPEN,LIVE,COMPLETED&sort=starts_at",
    }
  );
}

export async function fetchEventsByIdsRepo(
  eventIds: number[]
): Promise<RawEventRow[]> {
  if (eventIds.length === 0) return [];
  return directusItemsWhereIn<RawEventRow>(
    "vs_career_fair_event",
    "event_id",
    eventIds,
    EVENT_FIELDS
  );
}

export async function fetchEventByIdRepo(
  eventId: number
): Promise<RawEventRow | null> {
  return directusItem<RawEventRow>("vs_career_fair_event", eventId, {
    query: `fields=${EVENT_FIELDS}`,
  });
}

export async function fetchSchoolsByIdsRepo(
  schoolIds: number[]
): Promise<RawSchoolRow[]> {
  if (schoolIds.length === 0) return [];
  return directusItemsWhereIn<RawSchoolRow>(
    "vs_school",
    "school_id",
    schoolIds,
    "school_id,school_name,city_municipality,province"
  );
}

export async function fetchApprovedBoothsByEventIdsRepo(
  eventIds: number[]
): Promise<RawBoothRow[]> {
  if (eventIds.length === 0) return [];
  return directusItemsWhereIn<RawBoothRow>(
    "vs_career_fair_booth",
    "event_id",
    eventIds,
    BOOTH_FIELDS,
    { extra: "filter[booth_status][_in]=APPROVED,ACTIVE" }
  );
}

export async function fetchActiveRsvpsByEventIdsRepo(
  eventIds: number[]
): Promise<Array<{ rsvp_id: number; event_id: number; rsvp_status: string }>> {
  if (eventIds.length === 0) return [];
  return directusItemsWhereIn<{
    rsvp_id: number;
    event_id: number;
    rsvp_status: string;
  }>("vs_career_fair_rsvp", "event_id", eventIds, "rsvp_id,event_id,rsvp_status", {
    extra: "filter[rsvp_status][_in]=REGISTERED,ATTENDED",
  });
}

export async function fetchCompaniesByIdsRepo(
  companyIds: number[]
): Promise<RawCompanyRow[]> {
  if (companyIds.length === 0) return [];
  return directusItemsWhereIn<RawCompanyRow>(
    "vs_company",
    "company_id",
    companyIds,
    "company_id,company_name,company_logo,company_city,company_province,company_description,company_website,verification_status,is_active"
  );
}

export async function fetchActiveJobsByCompanyIdsRepo(
  companyIds: number[]
): Promise<RawJobPostingRow[]> {
  if (companyIds.length === 0) return [];
  return directusItemsWhereIn<RawJobPostingRow>(
    "vs_job_posting",
    "company_id",
    companyIds,
    "job_id,company_id,job_title,job_type,work_arrangement,job_location,job_department,experience_level,number_of_openings,salary_type,salary_min,salary_max,salary_negotiable,currency",
    { extra: "filter[status][_eq]=ACTIVE&sort=-created_at" }
  );
}

export async function createRsvpRepo(
  payload: Record<string, unknown>
): Promise<RawUserRsvpRow> {
  const res = await directusRequest<DirectusEnvelope<RawUserRsvpRow>>(
    "/items/vs_career_fair_rsvp",
    { method: "POST", body: payload }
  );
  return res.data;
}

export async function updateRsvpRepo(
  rsvpId: number,
  payload: Record<string, unknown>
): Promise<RawUserRsvpRow> {
  const res = await directusRequest<DirectusEnvelope<RawUserRsvpRow>>(
    `/items/vs_career_fair_rsvp/${rsvpId}`,
    { method: "PATCH", body: payload }
  );
  return res.data;
}
