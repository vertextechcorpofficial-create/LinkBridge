// src/modules/school-admin/career-fairs/services/career-fairs-student-rsvp.service.ts
import { nowDbManila } from "@/lib/datetime";
import { fetchSchoolByIdRepo } from "@/modules/school-admin/services/school-admin.repo";
import type { StudentCareerFairInviteView } from "../types/career-fairs.types";
import {
  assertRsvpIdentityInvariant,
  normalizeCareerFairEventRecord,
} from "./career-fairs.helpers";
import {
  fetchCareerFairEventByIdRepo,
  fetchRegisteredStudentBySchoolAndUserRepo,
  fetchRsvpForEventAndUserRepo,
  fetchRsvpsForEventRepo,
  insertRsvpInvitesBatchRepo,
  updateRsvpRepo,
} from "./career-fairs.repo";
import { CareerFairAppError } from "./career-fairs.service";

const REGISTERABLE_EVENT_STATUSES = new Set([
  "PUBLISHED",
  "REGISTRATION_OPEN",
  "LIVE",
]);

/**
 * Loads an event invitation/RSVP view for an authenticated student/freelancer.
 */
export async function getStudentCareerFairInviteView(
  userId: number,
  eventId: number
): Promise<StudentCareerFairInviteView> {
  const rawEvent = await fetchCareerFairEventByIdRepo(eventId);
  if (!rawEvent) {
    throw new CareerFairAppError(404, "Career fair event not found.");
  }

  const event = normalizeCareerFairEventRecord(rawEvent);
  const [school, existingRsvp, allRsvps] = await Promise.all([
    event.host_school_id ? fetchSchoolByIdRepo(event.host_school_id) : Promise.resolve(null),
    fetchRsvpForEventAndUserRepo(eventId, userId),
    fetchRsvpsForEventRepo(eventId),
  ]);

  // Enforce institution-exclusive access unless the user was invited or belongs to the host school
  if (event.access_scope === "INSTITUTION_EXCLUSIVE" && !existingRsvp) {
    if (!event.host_school_id) {
      throw new CareerFairAppError(403, "This event is restricted to partner students.");
    }
    const affiliated = await fetchRegisteredStudentBySchoolAndUserRepo(
      event.host_school_id,
      userId
    );
    if (!affiliated) {
      throw new CareerFairAppError(
        403,
        "This career fair is exclusive to enrolled or alumni students of the host school."
      );
    }
  }

  const activeRegisteredCount = allRsvps.filter(
    (r) => r.rsvp_status === "REGISTERED" || r.rsvp_status === "ATTENDED"
  ).length;

  const spotsRemaining =
    typeof event.max_attendees === "number" && event.max_attendees > 0
      ? Math.max(0, event.max_attendees - activeRegisteredCount)
      : null;

  const canRegister =
    REGISTERABLE_EVENT_STATUSES.has(event.event_status) &&
    (spotsRemaining === null || spotsRemaining > 0);

  return {
    event: {
      event_id: event.event_id,
      title: event.title,
      description: event.description,
      access_scope: event.access_scope,
      event_format: event.event_format,
      venue_address: event.venue_address,
      meeting_url: event.meeting_url,
      external_registration_url: event.external_registration_url,
      registration_opens_at: event.registration_opens_at,
      starts_at: event.starts_at,
      ends_at: event.ends_at,
      timezone: event.timezone,
      event_status: event.event_status,
      max_attendees: event.max_attendees,
    },
    school: school
      ? {
          school_id: Number(school.school_id),
          school_name: school.school_name,
          city_municipality: school.city_municipality ?? null,
          province: school.province ?? null,
        }
      : null,
    rsvp: existingRsvp
      ? {
          rsvp_id: existingRsvp.rsvp_id,
          rsvp_status: existingRsvp.rsvp_status,
          invited_at: existingRsvp.invited_at,
          registered_at: existingRsvp.registered_at,
        }
      : null,
    canRegister,
    spotsRemaining,
  };
}

/**
 * Confirms (`register`) or cancels (`cancel`) a student/freelancer's RSVP for an event,
 * persisting `rsvp_status = 'REGISTERED'` and `registered_at` so School Admin turnout counts increment.
 */
export async function respondToStudentCareerFairRsvp(
  userId: number,
  eventId: number,
  action: "register" | "cancel"
): Promise<StudentCareerFairInviteView> {
  const view = await getStudentCareerFairInviteView(userId, eventId);
  const { event, rsvp, spotsRemaining } = view;

  if (!REGISTERABLE_EVENT_STATUSES.has(event.event_status)) {
    throw new CareerFairAppError(
      400,
      `Registration cannot be modified while this event is ${event.event_status.toLowerCase()}.`
    );
  }

  const nowPH = nowDbManila();

  if (action === "cancel") {
    if (!rsvp) {
      throw new CareerFairAppError(404, "No RSVP record found to cancel.");
    }
    if (rsvp.rsvp_status === "ATTENDED") {
      throw new CareerFairAppError(400, "Cannot cancel an RSVP after already attending.");
    }
    await updateRsvpRepo(rsvp.rsvp_id, {
      rsvp_status: "CANCELLED",
    });
    return getStudentCareerFairInviteView(userId, eventId);
  }

  // action === "register"
  if (rsvp && (rsvp.rsvp_status === "REGISTERED" || rsvp.rsvp_status === "ATTENDED")) {
    return view;
  }

  if (spotsRemaining !== null && spotsRemaining <= 0) {
    throw new CareerFairAppError(
      409,
      "This career fair has reached its maximum student attendee capacity."
    );
  }

  if (rsvp) {
    await updateRsvpRepo(rsvp.rsvp_id, {
      rsvp_status: "REGISTERED",
      registered_at: nowPH,
    });
  } else {
    let studentId: number | null = null;
    if (event.access_scope === "INSTITUTION_EXCLUSIVE") {
      const rawEvent = await fetchCareerFairEventByIdRepo(eventId);
      const hostSchoolId = rawEvent?.host_school_id ? Number(rawEvent.host_school_id) : null;
      if (hostSchoolId) {
        const affiliated = await fetchRegisteredStudentBySchoolAndUserRepo(
          hostSchoolId,
          userId
        );
        studentId = affiliated?.student_id ?? null;
      }
    }
    assertRsvpIdentityInvariant(studentId, userId);
    await insertRsvpInvitesBatchRepo([
      {
        event_id: eventId,
        student_id: studentId,
        user_id: userId,
        rsvp_status: "REGISTERED",
        invited_at: null,
        registered_at: nowPH,
        first_checked_in_at: null,
        created_at: nowPH,
      },
    ]);
  }

  return getStudentCareerFairInviteView(userId, eventId);
}
