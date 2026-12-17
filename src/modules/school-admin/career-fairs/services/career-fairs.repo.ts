// src/modules/school-admin/career-fairs/services/career-fairs.repo.ts
import {
  directusItem,
  directusItems,
  directusItemsWhereIn,
  directusRequest,
} from "@/lib/server/directus";
import type { CareerFairRsvpRecord } from "../types/career-fairs.types";

interface DirectusEnvelope<T> {
  data: T;
}

/**
 * Fetches all career fair events hosted by a given school, ordered by start date descending.
 */
export async function fetchCareerFairEventsBySchoolRepo(
  schoolId: number
): Promise<Record<string, unknown>[]> {
  return directusItems<Record<string, unknown>>("vs_career_fair_event", {
    query: `filter[host_school_id][_eq]=${schoolId}&sort[]=-starts_at&sort[]=-event_id&fields=*&limit=200`,
  });
}

/**
 * Fetches a single career fair event by primary key.
 */
export async function fetchCareerFairEventByIdRepo(
  eventId: number
): Promise<Record<string, unknown> | null> {
  return directusItem<Record<string, unknown>>("vs_career_fair_event", eventId, {
    query: "fields=*",
  });
}

/**
 * Checks whether an event slug already exists in `vs_career_fair_event`.
 */
export async function checkEventSlugExistsRepo(slug: string): Promise<boolean> {
  const rows = await directusItems<{ event_id: number }>("vs_career_fair_event", {
    query: `filter[slug][_eq]=${encodeURIComponent(slug)}&fields=event_id&limit=1`,
  });
  return rows.length > 0;
}

/**
 * Inserts a new `vs_career_fair_event` record in Directus.
 */
export async function createCareerFairEventRepo(
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    "/items/vs_career_fair_event",
    {
      method: "POST",
      body: payload,
    }
  );
  return res.data;
}

/**
 * Updates an existing `vs_career_fair_event` record by ID.
 */
export async function updateCareerFairEventRepo(
  eventId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    `/items/vs_career_fair_event/${eventId}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
  return res.data;
}

/**
 * Fetches booth records across multiple `event_id`s for fast turnout aggregation.
 */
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

/**
 * Fetches full booth records for a single event ordered by creation date descending.
 */
export async function fetchBoothsForEventRepo(
  eventId: number
): Promise<Array<Record<string, unknown>>> {
  return directusItems<Record<string, unknown>>("vs_career_fair_booth", {
    query: `filter[event_id][_eq]=${eventId}&sort[]=-created_at&sort[]=-booth_id&fields=*&limit=500`,
  });
}

/**
 * Fetches a single booth record by ID.
 */
export async function fetchBoothByIdRepo(
  boothId: number
): Promise<Record<string, unknown> | null> {
  return directusItem<Record<string, unknown>>("vs_career_fair_booth", boothId, {
    query: "fields=*",
  });
}

/**
 * Inserts one or more employer booth invitation rows into `vs_career_fair_booth`.
 */
export async function insertBoothInvitesRepo(
  payloads: Array<Record<string, unknown>>
): Promise<Array<Record<string, unknown>>> {
  if (payloads.length === 0) return [];
  const res = await directusRequest<
    DirectusEnvelope<Record<string, unknown> | Array<Record<string, unknown>>>
  >("/items/vs_career_fair_booth", {
    method: "POST",
    body: payloads,
  });
  return Array.isArray(res.data) ? res.data : [res.data];
}

/**
 * Updates a single `vs_career_fair_booth` record by ID.
 */
export async function updateBoothRepo(
  boothId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    `/items/vs_career_fair_booth/${boothId}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
  return res.data;
}

/**
 * Fetches RSVP records across multiple `event_id`s for turnout aggregation.
 */
export async function fetchRsvpsByEventIdsRepo(
  eventIds: readonly number[]
): Promise<CareerFairRsvpRecord[]> {
  if (eventIds.length === 0) return [];
  return directusItemsWhereIn<CareerFairRsvpRecord>(
    "vs_career_fair_rsvp",
    "event_id",
    eventIds,
    "rsvp_id,event_id,student_id,user_id,rsvp_status,invited_at,registered_at,first_checked_in_at,created_at"
  );
}

/**
 * Fetches all RSVP records for a single career fair event.
 */
export async function fetchRsvpsForEventRepo(
  eventId: number
): Promise<CareerFairRsvpRecord[]> {
  return directusItems<CareerFairRsvpRecord>("vs_career_fair_rsvp", {
    query: `filter[event_id][_eq]=${eventId}&fields=rsvp_id,event_id,student_id,user_id,rsvp_status,invited_at,registered_at,first_checked_in_at,created_at&limit=-1`,
  });
}

/**
 * Inserts a batch of student cohort RSVP invitation records into `vs_career_fair_rsvp`.
 */
export async function insertRsvpInvitesBatchRepo(
  payloads: Array<Record<string, unknown>>
): Promise<CareerFairRsvpRecord[]> {
  if (payloads.length === 0) return [];
  const res = await directusRequest<
    DirectusEnvelope<CareerFairRsvpRecord | CareerFairRsvpRecord[]>
  >("/items/vs_career_fair_rsvp", {
    method: "POST",
    body: payloads,
  });
  return Array.isArray(res.data) ? res.data : [res.data];
}

/**
 * Fetches all roster students for a school with course metadata for cohort filtering & year extraction.
 */
export async function fetchSchoolStudentRosterForCohortsRepo(
  schoolId: number
): Promise<Array<Record<string, unknown>>> {
  return directusItems<Record<string, unknown>>("vs_school_student", {
    query: `filter[school_id][_eq]=${schoolId}&fields=student_id,school_id,first_name,last_name,email,school_course_id.school_course_id,school_course_id.course_name,school_year,is_alumni,invitation_status,registered_user_id&limit=-1`,
  });
}

/**
 * Fetches active degree programs for a school to populate cohort target selectors.
 */
export async function fetchActiveSchoolCoursesForCohortsRepo(
  schoolId: number
): Promise<Array<{ school_course_id: number; course_name: string; course_code: string | null }>> {
  const rows = await directusItems<Record<string, unknown>>("vs_school_course", {
    query: `filter[school_id][_eq]=${schoolId}&fields=school_course_id,course_name,course_code,course_status&sort[]=course_name&limit=500`,
  });

  return rows
    .filter((r) => String(r.course_status ?? "Active").toLowerCase() !== "inactive")
    .map((r) => ({
      school_course_id: Number(r.school_course_id),
      course_name: String(r.course_name ?? "Unnamed Program"),
      course_code: typeof r.course_code === "string" ? r.course_code : null,
    }))
    .filter((c) => Number.isSafeInteger(c.school_course_id) && c.school_course_id > 0);
}

/**
 * Resolves the configured platform timezone from `general_setting` (`setting_key = 'time_zone'`),
 * safely falling back to `"Asia/Manila"` if the table or row is absent.
 */
export async function fetchGeneralTimeZoneRepo(): Promise<string> {
  try {
    const rows = await directusItems<{ setting_value?: unknown }>("general_setting", {
      query: "filter[setting_key][_eq]=time_zone&fields=setting_value&limit=1",
    });
    const raw = rows[0]?.setting_value;
    if (typeof raw === "string" && raw.trim()) {
      return raw.trim();
    }
  } catch (err) {
    console.warn("[career-fairs.repo] Failed to read general_setting.time_zone; using Asia/Manila:", err);
  }
  return "Asia/Manila";
}

/**
 * Fetches all employer invite records (`vs_career_fair_employer_invite`) for an event.
 */
export async function fetchEmployerInvitesForEventRepo(
  eventId: number
): Promise<Array<Record<string, unknown>>> {
  return directusItems<Record<string, unknown>>("vs_career_fair_employer_invite", {
    query: `filter[event_id][_eq]=${eventId}&sort[]=-created_at&sort[]=-invite_id&fields=*&limit=500`,
  });
}

/**
 * Fetches a single employer invite by primary key.
 */
export async function fetchEmployerInviteByIdRepo(
  inviteId: number
): Promise<Record<string, unknown> | null> {
  return directusItem<Record<string, unknown>>(
    "vs_career_fair_employer_invite",
    inviteId,
    { query: "fields=*" }
  );
}

/**
 * Fetches a single employer invite by its unique `invite_token`.
 */
export async function fetchEmployerInviteByTokenRepo(
  token: string
): Promise<Record<string, unknown> | null> {
  const rows = await directusItems<Record<string, unknown>>(
    "vs_career_fair_employer_invite",
    {
      query: `filter[invite_token][_eq]=${encodeURIComponent(token)}&fields=*&limit=1`,
    }
  );
  return rows[0] ?? null;
}

/**
 * Inserts one or more employer invite rows into `vs_career_fair_employer_invite`.
 */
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

/**
 * Updates a single `vs_career_fair_employer_invite` record by ID.
 */
export async function updateEmployerInviteRepo(
  inviteId: number,
  payload: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const res = await directusRequest<DirectusEnvelope<Record<string, unknown>>>(
    `/items/vs_career_fair_employer_invite/${inviteId}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
  return res.data;
}

/**
 * Fetches a single RSVP record for an event + user pair.
 */
export async function fetchRsvpForEventAndUserRepo(
  eventId: number,
  userId: number
): Promise<CareerFairRsvpRecord | null> {
  const rows = await directusItems<CareerFairRsvpRecord>("vs_career_fair_rsvp", {
    query: `filter[event_id][_eq]=${eventId}&filter[user_id][_eq]=${userId}&fields=rsvp_id,event_id,student_id,user_id,rsvp_status,invited_at,registered_at,first_checked_in_at,created_at&limit=1`,
  });
  return rows[0] ?? null;
}

/**
 * Updates a single `vs_career_fair_rsvp` record by ID.
 */
export async function updateRsvpRepo(
  rsvpId: number,
  payload: Record<string, unknown>
): Promise<CareerFairRsvpRecord> {
  const res = await directusRequest<DirectusEnvelope<CareerFairRsvpRecord>>(
    `/items/vs_career_fair_rsvp/${rsvpId}`,
    {
      method: "PATCH",
      body: payload,
    }
  );
  return res.data;
}

/**
 * Fetches a registered student row for a given school and user_id (if affiliated).
 */
export async function fetchRegisteredStudentBySchoolAndUserRepo(
  schoolId: number,
  userId: number
): Promise<{ student_id: number; registered_user_id: number } | null> {
  const rows = await directusItems<{ student_id: number; registered_user_id: number }>(
    "vs_school_student",
    {
      query: `filter[school_id][_eq]=${schoolId}&filter[registered_user_id][_eq]=${userId}&filter[invitation_status][_eq]=Registered&fields=student_id,registered_user_id&limit=1`,
    }
  );
  return rows[0] ?? null;
}
