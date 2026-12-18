// src/modules/vos-admin/career-fairs/services/admin-career-fairs.service.ts
import { formatInterviewDateTime, nowDbManila, toDbManilaTimestamp } from "@/lib/datetime";
import { sanitizeHtml } from "@/lib/sanitize-html";
import { createEmployerNotification } from "@/lib/notifications/services/employer-notifications";
import { createFreelancerNotification } from "@/lib/notifications/services/freelancer-notifications";
import { createAuditRecordRepo } from "@/modules/vos-admin/audit-trail/services/audit.repo";
import type {
  AdminCareerFairEventWithStats,
  AdminCareerFairsListResponse,
  AdminHostScopeFilter,
} from "../types/admin-career-fairs.types";
import type {
  CreateAdminPlatformEventInput,
  PatchAdminEventInput,
} from "../types/admin-career-fairs.schema";
import {
  buildAdminEventTurnoutSummary,
  generatePlatformFairSlug,
  getAllowedNextEventStatuses,
  normalizeAdminCareerFairEvent,
  resolvePrimaryCompanyContactUserId,
  validateEventScheduleMutation,
  validateEventStatusTransition,
} from "./admin-career-fairs.helpers";
import {
  checkEventSlugExistsRepo,
  createCareerFairEventRepo,
  fetchAllCareerFairEventsRepo,
  fetchBoothsByEventIdsRepo,
  fetchBoothsForEventRepo,
  fetchCareerFairEventByIdRepo,
  fetchCompaniesByIdsRepo,
  fetchCompanyUsersByCompanyIdsRepo,
  fetchGeneralTimeZoneRepo,
  fetchRsvpsByEventIdsRepo,
  fetchRsvpsForEventRepo,
  fetchSchoolAdminUserIdsBySchoolIdRepo,
  fetchSchoolsByIdsRepo,
  updateCareerFairEventRepo,
} from "./admin-career-fairs.repo";

export class AdminCareerFairAppError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "AdminCareerFairAppError";
    this.status = status;
  }
}

export async function listAdminCareerFairs(
  hostFilter: AdminHostScopeFilter = "ALL"
): Promise<AdminCareerFairsListResponse> {
  const [rawEvents, timeZone] = await Promise.all([
    fetchAllCareerFairEventsRepo(hostFilter),
    fetchGeneralTimeZoneRepo(),
  ]);

  if (rawEvents.length === 0) {
    return {
      timeZone,
      events: [],
      summary: { platformFairs: 0, schoolFairs: 0, activeOrUpcoming: 0, confirmedBooths: 0 },
    };
  }

  const normalized = rawEvents.map(normalizeAdminCareerFairEvent);
  const eventIds = normalized.map((e) => e.event_id);
  const schoolIds = Array.from(
    new Set(
      normalized
        .map((e) => e.host_school_id)
        .filter((id): id is number => typeof id === "number" && id > 0)
    )
  );

  const [schoolsMap, allBooths, allRsvps] = await Promise.all([
    fetchSchoolsByIdsRepo(schoolIds),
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

  let platformFairs = 0;
  let schoolFairs = 0;
  let activeOrUpcoming = 0;
  let confirmedBooths = 0;

  const events: AdminCareerFairEventWithStats[] = normalized.map((ev) => {
    const turnout = buildAdminEventTurnoutSummary(
      boothsByEvent.get(ev.event_id) ?? [],
      rsvpsByEvent.get(ev.event_id) ?? []
    );
    if (ev.host_type === "PLATFORM") platformFairs++;
    else schoolFairs++;
    if (["PUBLISHED", "REGISTRATION_OPEN", "LIVE"].includes(ev.event_status)) {
      activeOrUpcoming++;
    }
    confirmedBooths += turnout.approvedBooths + turnout.activeBooths;

    return {
      ...ev,
      host_school_name: ev.host_school_id
        ? schoolsMap.get(ev.host_school_id) ?? `School #${ev.host_school_id}`
        : null,
      turnout,
      allowedNextStatuses: getAllowedNextEventStatuses(ev.event_status, ev.host_type),
    };
  });

  return {
    timeZone,
    events,
    summary: { platformFairs, schoolFairs, activeOrUpcoming, confirmedBooths },
  };
}

export async function getAdminCareerFairById(
  eventId: number
): Promise<AdminCareerFairEventWithStats> {
  const raw = await fetchCareerFairEventByIdRepo(eventId);
  if (!raw) throw new AdminCareerFairAppError(404, "Career fair event not found.");

  const event = normalizeAdminCareerFairEvent(raw);
  const [schoolsMap, booths, rsvps] = await Promise.all([
    event.host_school_id ? fetchSchoolsByIdsRepo([event.host_school_id]) : Promise.resolve(new Map()),
    fetchBoothsForEventRepo(eventId),
    fetchRsvpsForEventRepo(eventId),
  ]);

  return {
    ...event,
    host_school_name: event.host_school_id
      ? schoolsMap.get(event.host_school_id) ?? `School #${event.host_school_id}`
      : null,
    turnout: buildAdminEventTurnoutSummary(booths, rsvps),
    allowedNextStatuses: getAllowedNextEventStatuses(event.event_status, event.host_type),
  };
}

export async function createAdminPlatformCareerFair(
  adminId: number,
  input: CreateAdminPlatformEventInput
): Promise<AdminCareerFairEventWithStats> {
  const regDb = toDbManilaTimestamp(input.registration_opens_at);
  const startDb = toDbManilaTimestamp(input.starts_at);
  const endDb = toDbManilaTimestamp(input.ends_at);
  if (!regDb || !startDb || !endDb) {
    throw new AdminCareerFairAppError(400, "Invalid schedule timestamps.");
  }

  const scheduleCheck = validateEventScheduleMutation({
    registrationOpensAt: regDb,
    startsAt: startDb,
    endsAt: endDb,
  });
  if (!scheduleCheck.ok) {
    throw new AdminCareerFairAppError(400, scheduleCheck.error);
  }

  let slug = generatePlatformFairSlug(input.title);
  if (await checkEventSlugExistsRepo(slug)) {
    slug = generatePlatformFairSlug(
      input.title,
      `${Date.now().toString(36)}${Math.floor(Math.random() * 999)}`
    );
  }

  const [nowPH, timeZone] = [nowDbManila(), await fetchGeneralTimeZoneRepo()];
  const createdRaw = await createCareerFairEventRepo({
    host_type: "PLATFORM",
    host_school_id: null,
    title: input.title.trim(),
    slug,
    description: input.description ? sanitizeHtml(input.description) : null,
    banner_file_id: null,
    access_scope: "PUBLIC",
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
    target_course_ids: null,
    target_school_years: null,
    include_alumni: 1,
    registration_opens_at: regDb,
    starts_at: startDb,
    ends_at: endDb,
    timezone: timeZone,
    max_booths: input.max_booths ?? null,
    max_attendees: input.max_attendees ?? null,
    event_status: input.initial_status,
    cancel_reason: null,
    created_by_user_id: adminId,
    created_at: nowPH,
    updated_at: nowPH,
  });

  const normalized = normalizeAdminCareerFairEvent(createdRaw);

  await createAuditRecordRepo({
    event_type: "ADMIN_PLATFORM_CAREER_FAIR_CREATED",
    event_category: "ADMIN",
    action: "CREATE",
    status: "SUCCESS",
    actor_type: "ADMIN",
    actor_user_id: adminId,
    resource_type: "CAREER_FAIR_EVENT",
    resource_id: String(normalized.event_id),
    resource_name: normalized.title,
    organization_type: "PLATFORM",
    new_values: {
      event_status: normalized.event_status,
      event_format: normalized.event_format,
      starts_at: normalized.starts_at,
    },
  });

  return {
    ...normalized,
    host_school_name: null,
    turnout: buildAdminEventTurnoutSummary([], []),
    allowedNextStatuses: getAllowedNextEventStatuses(normalized.event_status, "PLATFORM"),
  };
}

export async function patchAdminCareerFair(
  adminId: number,
  eventId: number,
  input: PatchAdminEventInput
): Promise<AdminCareerFairEventWithStats> {
  const existing = await getAdminCareerFairById(eventId);
  const nowPH = nowDbManila();

  if (input.action === "transition_status") {
    if (existing.host_type === "SCHOOL" && input.target_status !== "CANCELLED") {
      throw new AdminCareerFairAppError(
        403,
        "For school-hosted fairs, administrators may only perform compliance cancellation."
      );
    }

    const check = validateEventStatusTransition(
      existing.event_status,
      input.target_status,
      input.cancel_reason
    );
    if (!check.ok) throw new AdminCareerFairAppError(400, check.error);

    const patchPayload: Record<string, unknown> = {
      event_status: input.target_status,
      updated_at: nowPH,
    };
    if (input.target_status === "CANCELLED") {
      patchPayload.cancel_reason = input.cancel_reason?.trim() || null;
    }

    const updatedRaw = await updateCareerFairEventRepo(eventId, patchPayload);
    const updated = normalizeAdminCareerFairEvent(updatedRaw);

    if (input.target_status === "CANCELLED") {
      await notifyOnAdminEventCancelled(
        updated,
        existing.host_school_name ?? "LinkBridge Platform",
        input.cancel_reason?.trim() || "Cancelled by administrator."
      );
    }

    await createAuditRecordRepo({
      event_type:
        existing.host_type === "SCHOOL" && input.target_status === "CANCELLED"
          ? "ADMIN_COMPLIANCE_EVENT_CANCELLED"
          : "ADMIN_CAREER_FAIR_STATUS_CHANGED",
      event_category: "ADMIN",
      action: existing.host_type === "SCHOOL" ? "OVERRIDE" : "STATUS_CHANGE",
      status: "SUCCESS",
      actor_type: "ADMIN",
      actor_user_id: adminId,
      resource_type: "CAREER_FAIR_EVENT",
      resource_id: String(eventId),
      resource_name: updated.title,
      organization_type: existing.host_type === "SCHOOL" ? "SCHOOL" : "PLATFORM",
      organization_id: existing.host_school_id,
      reason: input.cancel_reason?.trim() || null,
      old_values: { event_status: existing.event_status },
      new_values: { event_status: updated.event_status },
    });

    return {
      ...updated,
      host_school_name: existing.host_school_name,
      turnout: existing.turnout,
      allowedNextStatuses: getAllowedNextEventStatuses(updated.event_status, updated.host_type),
    };
  }

  // update_details -> platform fairs only
  if (existing.host_type !== "PLATFORM") {
    throw new AdminCareerFairAppError(
      403,
      "Only platform-hosted career fairs can be edited directly by administrators."
    );
  }
  if (existing.event_status === "COMPLETED" || existing.event_status === "CANCELLED") {
    throw new AdminCareerFairAppError(
      400,
      `Cannot edit a ${existing.event_status.toLowerCase()} career fair.`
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
    throw new AdminCareerFairAppError(400, "Invalid schedule timestamps.");
  }

  const scheduleCheck = validateEventScheduleMutation({
    currentStatus: existing.event_status,
    existingStartsAt: existing.starts_at,
    existingEndsAt: existing.ends_at,
    registrationOpensAt: nextReg,
    startsAt: nextStart,
    endsAt: nextEnd,
  });
  if (!scheduleCheck.ok) throw new AdminCareerFairAppError(400, scheduleCheck.error);

  const activeApproved = existing.turnout.approvedBooths + existing.turnout.activeBooths;
  if (
    input.max_booths !== undefined &&
    input.max_booths !== null &&
    input.max_booths < activeApproved
  ) {
    throw new AdminCareerFairAppError(
      409,
      `Max booths cannot be below the ${activeApproved} confirmed booths.`
    );
  }

  const nextFormat = input.event_format ?? existing.event_format;
  const nextVenue =
    input.venue_address !== undefined
      ? input.venue_address?.trim() || null
      : existing.venue_address;
  if ((nextFormat === "ONSITE" || nextFormat === "HYBRID") && (!nextVenue || nextVenue.length < 3)) {
    throw new AdminCareerFairAppError(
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
  if (input.max_booths !== undefined) payload.max_booths = input.max_booths;
  if (input.max_attendees !== undefined) payload.max_attendees = input.max_attendees;

  const updatedRaw = await updateCareerFairEventRepo(eventId, payload);
  const updated = normalizeAdminCareerFairEvent(updatedRaw);

  await createAuditRecordRepo({
    event_type: "ADMIN_PLATFORM_CAREER_FAIR_UPDATED",
    event_category: "ADMIN",
    action: "UPDATE",
    status: "SUCCESS",
    actor_type: "ADMIN",
    actor_user_id: adminId,
    resource_type: "CAREER_FAIR_EVENT",
    resource_id: String(eventId),
    resource_name: updated.title,
    organization_type: "PLATFORM",
    new_values: { title: updated.title, event_format: updated.event_format },
  });

  return {
    ...updated,
    host_school_name: null,
    turnout: existing.turnout,
    allowedNextStatuses: getAllowedNextEventStatuses(updated.event_status, "PLATFORM"),
  };
}

async function notifyOnAdminEventCancelled(
  event: {
    event_id: number;
    host_type: "SCHOOL" | "PLATFORM";
    host_school_id: number | null;
    title: string;
    starts_at: string;
    timezone: string;
  },
  hostLabel: string,
  reason: string
): Promise<void> {
  try {
    const [booths, rsvps] = await Promise.all([
      fetchBoothsForEventRepo(event.event_id),
      fetchRsvpsForEventRepo(event.event_id),
    ]);

    const uniqueCompanyIds = Array.from(
      new Set(
        booths
          .filter((b) => String(b.booth_status ?? "").toUpperCase() !== "WITHDRAWN")
          .map((b) => Number(b.company_id))
          .filter((id) => Number.isSafeInteger(id) && id > 0)
      )
    );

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
            message: `${hostLabel} career fair "${event.title}" (${formattedStart}) was cancelled by platform administration. Reason: ${reason}`,
            action_url: "/linkbridge/client/dashboard",
            payload: { event_id: event.event_id, reason },
          });
        })
      );
    }

    const activeAttendeeIds = Array.from(
      new Set(
        rsvps
          .filter((r) => r.rsvp_status !== "CANCELLED" && r.user_id)
          .map((r) => Number(r.user_id))
          .filter((uid) => Number.isSafeInteger(uid) && uid > 0)
      )
    );
    await Promise.allSettled(
      activeAttendeeIds.map((uid) =>
        createFreelancerNotification({
          recipient_user_id: uid,
          event_type: "CAREER_FAIR_CANCELLED",
          entity_type: "CAREER_FAIR_EVENT",
          entity_id: event.event_id,
          category: "INTERVIEWS",
          title: `Career Fair Cancelled: ${event.title}`,
          message: `"${event.title}" was cancelled. Reason: ${reason}`,
          action_url: "/linkbridge/freelancer/dashboard",
          payload: { event_id: event.event_id, reason },
        })
      )
    );

    if (event.host_type === "SCHOOL" && event.host_school_id) {
      const schoolAdminIds = await fetchSchoolAdminUserIdsBySchoolIdRepo(event.host_school_id);
      await Promise.allSettled(
        schoolAdminIds.map((uid) =>
          createFreelancerNotification({
            recipient_user_id: uid,
            event_type: "CAREER_FAIR_COMPLIANCE_CANCELLED",
            entity_type: "CAREER_FAIR_EVENT",
            entity_id: event.event_id,
            category: "INTERVIEWS",
            title: `Event Cancelled by Admin: ${event.title}`,
            message: `LinkBridge administration cancelled "${event.title}". Reason: ${reason}`,
            action_url: "/linkbridge/school-admin/career-fairs",
            payload: { event_id: event.event_id, reason },
          })
        )
      );
    }
  } catch (err) {
    console.error("[admin-career-fairs.service] Cancel notification error:", err);
  }
}
