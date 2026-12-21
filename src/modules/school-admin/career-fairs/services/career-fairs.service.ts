// src/modules/school-admin/career-fairs/services/career-fairs.service.ts
import { formatInterviewDateTime, nowDbManila, toDbManilaTimestamp } from "@/lib/datetime";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { createEmployerNotification } from "@/lib/notifications/services/employer-notifications";
import { createFreelancerNotification } from "@/lib/notifications/services/freelancer-notifications";
import { fetchSchoolByUserIdRepo } from "@/modules/school-admin/services/school-admin.repo";
import type {
  CareerFairEventWithStats,
  SchoolCareerFairsListResponse,
  SchoolGateStatus,
} from "../types/career-fairs.types";
import type {
  CreateCareerFairEventInput,
  PatchCareerFairEventInput,
} from "../types/career-fairs.schema";
import {
  assertSchoolHostInvariant,
  buildEventTurnoutSummary,
  evaluateSchoolEventGate,
  generateCareerFairSlug,
  getAllowedNextEventStatuses,
  normalizeCareerFairEventRecord,
  resolvePrimaryCompanyContactUserId,
  validateEventScheduleMutation,
  validateEventStatusTransition,
} from "./career-fairs.helpers";
import {
  checkEventSlugExistsRepo,
  createCareerFairEventRepo,
  fetchActiveSchoolCoursesForCohortsRepo,
  fetchBoothsByEventIdsRepo,
  fetchBoothsForEventRepo,
  fetchCareerFairEventByIdRepo,
  fetchCareerFairEventsBySchoolRepo,
  fetchGeneralTimeZoneRepo,
  fetchRsvpsByEventIdsRepo,
  fetchRsvpsForEventRepo,
  fetchSchoolStudentRosterForCohortsRepo,
  updateCareerFairEventRepo,
} from "./career-fairs.repo";
import {
  fetchCompaniesByIdsRepo,
  fetchCompanyUsersByCompanyIdsRepo,
} from "./career-fairs-employers.repo";

export class CareerFairAppError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "CareerFairAppError";
    this.status = status;
  }
}

/**
 * Resolves the School Admin's active school and evaluates the verified + active school gate.
 */
export async function resolveSchoolAdminContext(userId: number): Promise<{
  schoolGate: SchoolGateStatus;
}> {
  const school = await fetchSchoolByUserIdRepo(userId);
  if (!school) {
    throw new CareerFairAppError(404, "No assigned school profile found for this account.");
  }

  return {
    schoolGate: evaluateSchoolEventGate(school),
  };
}

/**
 * Lists all career fair events hosted by the School Admin's school with aggregated turnout stats,
 * plus the school gate verdict and available cohort courses/years.
 */
export async function listSchoolCareerFairs(
  userId: number
): Promise<SchoolCareerFairsListResponse> {
  const { schoolGate } = await resolveSchoolAdminContext(userId);
  const schoolId = schoolGate.schoolId;

  const [rawEvents, availableCourses, rawRoster, timeZone] = await Promise.all([
    fetchCareerFairEventsBySchoolRepo(schoolId),
    fetchActiveSchoolCoursesForCohortsRepo(schoolId),
    fetchSchoolStudentRosterForCohortsRepo(schoolId),
    fetchGeneralTimeZoneRepo(),
  ]);

  const yearsSet = new Set<string>();
  for (const s of rawRoster) {
    if (typeof s.school_year === "string" && s.school_year.trim()) {
      yearsSet.add(s.school_year.trim());
    }
  }
  const availableSchoolYears = Array.from(yearsSet).sort().reverse();

  if (rawEvents.length === 0) {
    return {
      timeZone,
      schoolGate,
      events: [],
      availableCourses,
      availableSchoolYears,
    };
  }

  const normalized = rawEvents.map(normalizeCareerFairEventRecord);
  const eventIds = normalized.map((e) => e.event_id);

  const [allBooths, allRsvps] = await Promise.all([
    fetchBoothsByEventIdsRepo(eventIds),
    fetchRsvpsByEventIdsRepo(eventIds),
  ]);

  const boothsByEvent = new Map<number, Array<Record<string, unknown>>>();
  for (const b of allBooths) {
    const eid = Number(b.event_id);
    const list = boothsByEvent.get(eid) ?? [];
    list.push(b);
    boothsByEvent.set(eid, list);
  }

  const rsvpsByEvent = new Map<number, Array<{ rsvp_status?: string | null }>>();
  for (const r of allRsvps) {
    const eid = Number(r.event_id);
    const list = rsvpsByEvent.get(eid) ?? [];
    list.push(r);
    rsvpsByEvent.set(eid, list);
  }

  const events: CareerFairEventWithStats[] = normalized.map((ev) => ({
    ...ev,
    turnout: buildEventTurnoutSummary(
      boothsByEvent.get(ev.event_id) ?? [],
      rsvpsByEvent.get(ev.event_id) ?? []
    ),
    allowedNextStatuses: getAllowedNextEventStatuses(ev.event_status),
  }));

  return {
    timeZone,
    schoolGate,
    events,
    availableCourses,
    availableSchoolYears,
  };
}

/**
 * Fetches a single event owned by the School Admin's school with full turnout counts.
 */
export async function getOwnedSchoolCareerFair(
  userId: number,
  eventId: number
): Promise<{ schoolGate: SchoolGateStatus; event: CareerFairEventWithStats }> {
  const { schoolGate } = await resolveSchoolAdminContext(userId);
  const raw = await fetchCareerFairEventByIdRepo(eventId);
  if (!raw) {
    throw new CareerFairAppError(404, "Career fair event not found.");
  }

  const event = normalizeCareerFairEventRecord(raw);
  if (event.host_school_id !== schoolGate.schoolId) {
    throw new CareerFairAppError(403, "Forbidden: unauthorized access to another institution's event.");
  }

  const [booths, rsvps] = await Promise.all([
    fetchBoothsForEventRepo(eventId),
    fetchRsvpsForEventRepo(eventId),
  ]);

  return {
    schoolGate,
    event: {
      ...event,
      turnout: buildEventTurnoutSummary(booths, rsvps),
      allowedNextStatuses: getAllowedNextEventStatuses(event.event_status),
    },
  };
}

/**
 * Creates a new career fair event (`DRAFT` or `PUBLISHED`) after verifying the school gate.
 */
export async function createSchoolCareerFair(
  userId: number,
  input: CreateCareerFairEventInput
): Promise<CareerFairEventWithStats> {
  const { schoolGate } = await resolveSchoolAdminContext(userId);
  if (!schoolGate.canManageEvents) {
    throw new CareerFairAppError(
      403,
      schoolGate.gateReason ?? "Only verified and active schools can create or publish career fairs."
    );
  }

  assertSchoolHostInvariant("SCHOOL", schoolGate.schoolId);

  const regDb = toDbManilaTimestamp(input.registration_opens_at);
  const startDb = toDbManilaTimestamp(input.starts_at);
  const endDb = toDbManilaTimestamp(input.ends_at);

  if (!regDb || !startDb || !endDb) {
    throw new CareerFairAppError(400, "Invalid Asia/Manila schedule timestamps.");
  }

  const scheduleCheck = validateEventScheduleMutation({
    registrationOpensAt: regDb,
    startsAt: startDb,
    endsAt: endDb,
  });
  if (!scheduleCheck.ok) {
    throw new CareerFairAppError(400, scheduleCheck.error);
  }

  let slug = generateCareerFairSlug(input.title, schoolGate.schoolId);
  if (await checkEventSlugExistsRepo(slug)) {
    slug = generateCareerFairSlug(
      input.title,
      schoolGate.schoolId,
      `${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`
    );
  }

  const nowPH = nowDbManila();
  const timeZone = await fetchGeneralTimeZoneRepo();
  const sanitizedDescription = input.description ? sanitizeHtml(input.description) : null;

  const createdRaw = await createCareerFairEventRepo({
    host_type: "SCHOOL",
    host_school_id: schoolGate.schoolId,
    title: input.title.trim(),
    slug,
    description: sanitizedDescription || null,
    banner_file_id: input.banner_file_id?.trim() || null,
    access_scope: input.access_scope,
    event_format: input.event_format,
    venue_address:
      input.event_format === "ONSITE" || input.event_format === "HYBRID"
        ? input.venue_address?.trim() || null
        : null,
    meeting_url:
      input.event_format === "ONLINE" || input.event_format === "HYBRID"
        ? input.meeting_url?.trim() || null
        : null,
    external_registration_url: input.external_registration_url?.trim() || null,
    target_course_ids:
      input.target_course_ids && input.target_course_ids.length > 0
        ? input.target_course_ids
        : null,
    target_school_years:
      input.target_school_years && input.target_school_years.length > 0
        ? input.target_school_years
        : null,
    include_alumni: input.include_alumni ? 1 : 0,
    registration_opens_at: regDb,
    starts_at: startDb,
    ends_at: endDb,
    timezone: timeZone,
    max_booths: input.max_booths ?? null,
    max_attendees: input.max_attendees ?? null,
    event_status: input.initial_status,
    cancel_reason: null,
    created_by_user_id: userId,
    created_at: nowPH,
    updated_at: nowPH,
  });

  const normalized = normalizeCareerFairEventRecord(createdRaw);
  return {
    ...normalized,
    turnout: buildEventTurnoutSummary([], []),
    allowedNextStatuses: getAllowedNextEventStatuses(normalized.event_status),
  };
}

/**
 * Updates event details/schedule OR transitions `event_status` (including cancellation fan-out).
 */
export async function patchSchoolCareerFair(
  userId: number,
  eventId: number,
  input: PatchCareerFairEventInput
): Promise<CareerFairEventWithStats> {
  const { schoolGate, event: existing } = await getOwnedSchoolCareerFair(userId, eventId);

  if (!schoolGate.canManageEvents) {
    throw new CareerFairAppError(
      403,
      schoolGate.gateReason ?? "Only verified and active schools can manage career fair events."
    );
  }

  const nowPH = nowDbManila();

  if (input.action === "transition_status") {
    const check = validateEventStatusTransition(
      existing.event_status,
      input.target_status,
      input.cancel_reason
    );
    if (!check.ok) {
      throw new CareerFairAppError(400, check.error);
    }

    const patchPayload: Record<string, unknown> = {
      event_status: input.target_status,
      updated_at: nowPH,
    };
    if (input.target_status === "CANCELLED") {
      patchPayload.cancel_reason = input.cancel_reason?.trim() || null;
    }

    const updatedRaw = await updateCareerFairEventRepo(eventId, patchPayload);
    const updated = normalizeCareerFairEventRecord(updatedRaw);

    if (input.target_status === "CANCELLED") {
      await notifyParticipantsOnEventCancelled(
        updated,
        schoolGate.schoolName,
        input.cancel_reason?.trim() || "Cancelled by host school."
      );
    }

    return {
      ...updated,
      turnout: existing.turnout,
      allowedNextStatuses: getAllowedNextEventStatuses(updated.event_status),
    };
  }

  // action === "update_details"
  if (
    existing.event_status === "COMPLETED" ||
    existing.event_status === "CANCELLED"
  ) {
    throw new CareerFairAppError(
      400,
      `Cannot edit details of a ${existing.event_status.toLowerCase()} career fair.`
    );
  }

  const nextReg = input.registration_opens_at
    ? toDbManilaTimestamp(input.registration_opens_at)
    : existing.registration_opens_at;
  const nextStart = input.starts_at
    ? toDbManilaTimestamp(input.starts_at)
    : existing.starts_at;
  const nextEnd = input.ends_at
    ? toDbManilaTimestamp(input.ends_at)
    : existing.ends_at;

  if (!nextReg || !nextStart || !nextEnd) {
    throw new CareerFairAppError(400, "Invalid Asia/Manila schedule timestamps.");
  }

  const scheduleCheck = validateEventScheduleMutation({
    currentStatus: existing.event_status,
    existingStartsAt: existing.starts_at,
    existingEndsAt: existing.ends_at,
    registrationOpensAt: nextReg,
    startsAt: nextStart,
    endsAt: nextEnd,
  });
  if (!scheduleCheck.ok) {
    throw new CareerFairAppError(400, scheduleCheck.error);
  }

  const activeApprovedBooths =
    existing.turnout.approvedBooths + existing.turnout.activeBooths;
  if (
    input.max_booths !== undefined &&
    input.max_booths !== null &&
    input.max_booths < activeApprovedBooths
  ) {
    throw new CareerFairAppError(
      409,
      `Max booths cannot be set below the ${activeApprovedBooths} already approved booths.`
    );
  }

  const nextFormat = input.event_format ?? existing.event_format;
  const nextVenue =
    input.venue_address !== undefined
      ? input.venue_address?.trim() || null
      : existing.venue_address;
  if ((nextFormat === "ONSITE" || nextFormat === "HYBRID") && (!nextVenue || nextVenue.length < 3)) {
    throw new CareerFairAppError(
      400,
      "Venue address is required for on-site or hybrid career fairs."
    );
  }

  const payload: Record<string, unknown> = {
    registration_opens_at: nextReg,
    starts_at: nextStart,
    ends_at: nextEnd,
    updated_at: nowPH,
  };

  if (input.title !== undefined) payload.title = input.title.trim();
  if (input.description !== undefined) {
    payload.description = input.description ? sanitizeHtml(input.description) : null;
  }
  if (input.banner_file_id !== undefined) {
    payload.banner_file_id = input.banner_file_id?.trim() || null;
  }
  if (input.access_scope !== undefined) payload.access_scope = input.access_scope;
  if (input.event_format !== undefined) payload.event_format = input.event_format;
  if (input.venue_address !== undefined || input.event_format !== undefined) {
    payload.venue_address =
      nextFormat === "ONSITE" || nextFormat === "HYBRID" ? nextVenue : null;
  }
  if (input.meeting_url !== undefined || input.event_format !== undefined) {
    const nextMeeting =
      input.meeting_url !== undefined ? input.meeting_url?.trim() || null : existing.meeting_url;
    payload.meeting_url =
      nextFormat === "ONLINE" || nextFormat === "HYBRID" ? nextMeeting : null;
  }
  if (input.external_registration_url !== undefined) {
    payload.external_registration_url = input.external_registration_url?.trim() || null;
  }
  if (input.target_course_ids !== undefined) {
    payload.target_course_ids =
      input.target_course_ids && input.target_course_ids.length > 0
        ? input.target_course_ids
        : null;
  }
  if (input.target_school_years !== undefined) {
    payload.target_school_years =
      input.target_school_years && input.target_school_years.length > 0
        ? input.target_school_years
        : null;
  }
  if (input.include_alumni !== undefined) {
    payload.include_alumni = input.include_alumni ? 1 : 0;
  }
  if (input.max_booths !== undefined) payload.max_booths = input.max_booths;
  if (input.max_attendees !== undefined) payload.max_attendees = input.max_attendees;

  const updatedRaw = await updateCareerFairEventRepo(eventId, payload);
  const updated = normalizeCareerFairEventRecord(updatedRaw);

  return {
    ...updated,
    turnout: existing.turnout,
    allowedNextStatuses: getAllowedNextEventStatuses(updated.event_status),
  };
}

async function notifyParticipantsOnEventCancelled(
  event: { event_id: number; title: string; starts_at: string; timezone?: string },
  schoolName: string,
  reason: string
): Promise<void> {
  try {
    const [booths, rsvps] = await Promise.all([
      fetchBoothsForEventRepo(event.event_id),
      fetchRsvpsForEventRepo(event.event_id),
    ]);

    const activeCompanyIds = booths
      .filter((b) => String(b.booth_status ?? "").toUpperCase() !== "WITHDRAWN")
      .map((b) => Number(b.company_id))
      .filter((id) => Number.isSafeInteger(id) && id > 0);

    const uniqueCompanyIds = Array.from(new Set(activeCompanyIds));
    if (uniqueCompanyIds.length > 0) {
      const [companiesMap, companyUsersMap] = await Promise.all([
        fetchCompaniesByIdsRepo(uniqueCompanyIds),
        fetchCompanyUsersByCompanyIdsRepo(uniqueCompanyIds),
      ]);

      const formattedStart = formatInterviewDateTime(event.starts_at, {
        timeZone: event.timezone,
        includeTimeZoneLabel: false,
      });
      await Promise.allSettled(
        uniqueCompanyIds.map(async (cid) => {
          const comp = companiesMap.get(cid);
          const recipientId = resolvePrimaryCompanyContactUserId(
            companyUsersMap.get(cid) ?? [],
            comp?.created_by_user_id
          );
          if (!recipientId) return;

          await createEmployerNotification({
            recipient_user_id: recipientId,
            event_type: "CAREER_FAIR_CANCELLED",
            entity_type: "CAREER_FAIR_EVENT",
            entity_id: event.event_id,
            category: "INTERVIEWS",
            title: `Career Fair Cancelled: ${event.title}`,
            message: `${schoolName} cancelled "${event.title}" (originally ${formattedStart}). Reason: ${reason}`,
            action_url: "/linkbridge/client/dashboard",
            payload: { event_id: event.event_id, school_name: schoolName, reason },
          });
        })
      );
    }

    const activeStudentUserIds = Array.from(
      new Set(
        rsvps
          .filter((r) => r.rsvp_status !== "CANCELLED" && r.user_id)
          .map((r) => Number(r.user_id))
          .filter((uid) => Number.isSafeInteger(uid) && uid > 0)
      )
    );

    if (activeStudentUserIds.length > 0) {
      await Promise.allSettled(
        activeStudentUserIds.map((uid) =>
          createFreelancerNotification({
            recipient_user_id: uid,
            event_type: "CAREER_FAIR_CANCELLED",
            entity_type: "CAREER_FAIR_EVENT",
            entity_id: event.event_id,
            category: "INTERVIEWS",
            title: `Campus Career Fair Cancelled: ${event.title}`,
            message: `${schoolName} cancelled "${event.title}". Reason: ${reason}`,
            action_url: "/linkbridge/freelancer/dashboard",
            payload: { event_id: event.event_id, school_name: schoolName, reason },
          })
        )
      );
    }
  } catch (err) {
    console.error("[career-fairs.service] Cancellation notification fan-out warning:", err);
  }
}
