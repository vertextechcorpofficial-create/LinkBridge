// src/modules/freelancer/career-fairs/services/freelancer-career-fairs.service.ts
import { nowDbManila } from "@/lib/datetime";
import type {
  FreelancerBoothFormat,
  FreelancerBoothJobPreview,
  FreelancerCareerFairAccessScope,
  FreelancerCareerFairEventStatus,
  FreelancerCareerFairFormat,
  FreelancerCareerFairHostInfo,
  FreelancerCareerFairHostType,
  FreelancerCareerFairHubItem,
  FreelancerCareerFairLobbyResponse,
  FreelancerCareerFairsHubResponse,
  FreelancerLobbyBoothCard,
  FreelancerRsvpRecord,
  FreelancerRsvpStatus,
} from "../types/freelancer-career-fairs.types";
import {
  createRsvpRepo,
  fetchActiveJobsByCompanyIdsRepo,
  fetchActiveRsvpsByEventIdsRepo,
  fetchApprovedBoothsByEventIdsRepo,
  fetchCompaniesByIdsRepo,
  fetchEventByIdRepo,
  fetchEventsByIdsRepo,
  fetchGeneralTimeZoneRepo,
  fetchPublicNonDraftEventsRepo,
  fetchRsvpForEventAndUserRepo,
  fetchSchoolExclusiveEventsRepo,
  fetchSchoolsByIdsRepo,
  fetchUserRsvpsRepo,
  fetchUserSchoolAffiliationsRepo,
  normalizeAssetUrl,
  updateRsvpRepo,
  type RawEventRow,
  type RawSchoolRow,
  type RawUserRsvpRow,
} from "./freelancer-career-fairs.repo";

export class FreelancerCareerFairError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "FreelancerCareerFairError";
    this.status = status;
  }
}

const REGISTERABLE_STATUSES = new Set<FreelancerCareerFairEventStatus>([
  "PUBLISHED",
  "REGISTRATION_OPEN",
  "LIVE",
]);

const ENTITY_MAP: Record<string, string> = {
  "&nbsp;": " ",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
};

function stripHtml(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/gi, (m) => ENTITY_MAP[m.toLowerCase()] ?? " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

function normalizeHostType(raw: unknown): FreelancerCareerFairHostType {
  return raw === "PLATFORM" ? "PLATFORM" : "SCHOOL";
}

function normalizeScope(raw: unknown): FreelancerCareerFairAccessScope {
  return raw === "PUBLIC" ? "PUBLIC" : "INSTITUTION_EXCLUSIVE";
}

function normalizeFormat(raw: unknown): FreelancerCareerFairFormat {
  if (raw === "ONSITE" || raw === "HYBRID") return raw;
  return "ONLINE";
}

function normalizeBoothFormat(raw: unknown): FreelancerBoothFormat {
  if (raw === "ONSITE" || raw === "HYBRID") return raw;
  return "ONLINE";
}

function normalizeEventStatus(raw: unknown): FreelancerCareerFairEventStatus {
  if (
    raw === "DRAFT" ||
    raw === "PUBLISHED" ||
    raw === "REGISTRATION_OPEN" ||
    raw === "LIVE" ||
    raw === "COMPLETED" ||
    raw === "CANCELLED"
  ) {
    return raw;
  }
  return "PUBLISHED";
}

function normalizeRsvpStatus(raw: unknown): FreelancerRsvpStatus {
  if (raw === "REGISTERED" || raw === "ATTENDED" || raw === "CANCELLED") {
    return raw;
  }
  return "INVITED";
}

function mapRsvp(row: RawUserRsvpRow | null | undefined): FreelancerRsvpRecord | null {
  if (!row) return null;
  return {
    rsvp_id: Number(row.rsvp_id),
    rsvp_status: normalizeRsvpStatus(row.rsvp_status),
    invited_at: row.invited_at ?? null,
    registered_at: row.registered_at ?? null,
    first_checked_in_at: row.first_checked_in_at ?? null,
  };
}

function buildHostInfo(
  event: RawEventRow,
  schoolsMap: Map<number, RawSchoolRow>
): FreelancerCareerFairHostInfo {
  const hostType = normalizeHostType(event.host_type);
  if (hostType === "PLATFORM") {
    return {
      hostType: "PLATFORM",
      displayName: "LinkBridge Platform",
      schoolId: null,
      cityMunicipality: null,
      province: null,
    };
  }
  const schoolId = event.host_school_id ? Number(event.host_school_id) : null;
  const school = schoolId ? schoolsMap.get(schoolId) : undefined;
  return {
    hostType: "SCHOOL",
    displayName: school?.school_name?.trim() || "Partner Institution",
    schoolId,
    cityMunicipality: school?.city_municipality ?? null,
    province: school?.province ?? null,
  };
}

function statusSortRank(status: FreelancerCareerFairEventStatus): number {
  if (status === "LIVE") return 0;
  if (status === "REGISTRATION_OPEN") return 1;
  if (status === "PUBLISHED") return 2;
  if (status === "COMPLETED") return 3;
  return 4;
}

/**
 * Lists all career fair events eligible for the logged-in freelancer/student.
 */
export async function listEligibleFreelancerCareerFairs(
  userId: number
): Promise<FreelancerCareerFairsHubResponse> {
  const [timeZone, affiliations, userRsvps, publicEvents] = await Promise.all([
    fetchGeneralTimeZoneRepo(),
    fetchUserSchoolAffiliationsRepo(userId),
    fetchUserRsvpsRepo(userId),
    fetchPublicNonDraftEventsRepo(),
  ]);

  const schoolIds = Array.from(
    new Set(affiliations.map((a) => Number(a.school_id)).filter((id) => id > 0))
  );
  const rsvpEventIds = Array.from(
    new Set(userRsvps.map((r) => Number(r.event_id)).filter((id) => id > 0))
  );

  const [exclusiveEvents, rsvpEvents] = await Promise.all([
    fetchSchoolExclusiveEventsRepo(schoolIds),
    fetchEventsByIdsRepo(rsvpEventIds),
  ]);

  const rsvpByEventId = new Map<number, RawUserRsvpRow>();
  for (const r of userRsvps) {
    rsvpByEventId.set(Number(r.event_id), r);
  }

  const eventsById = new Map<number, RawEventRow>();
  for (const ev of [...publicEvents, ...exclusiveEvents, ...rsvpEvents]) {
    const id = Number(ev.event_id);
    if (!Number.isSafeInteger(id) || id <= 0) continue;
    const status = normalizeEventStatus(ev.event_status);
    if (status === "DRAFT") continue;
    if (status === "CANCELLED" && !rsvpByEventId.has(id)) continue;
    eventsById.set(id, ev);
  }

  const eligibleRaw = Array.from(eventsById.values());
  if (eligibleRaw.length === 0) {
    return {
      timeZone,
      summary: { totalEligible: 0, myRsvps: 0, invitedPending: 0, liveNow: 0 },
      events: [],
    };
  }

  const eventIds = eligibleRaw.map((e) => Number(e.event_id));
  const hostSchoolIds = Array.from(
    new Set(
      eligibleRaw
        .map((e) => (e.host_school_id ? Number(e.host_school_id) : 0))
        .filter((id) => id > 0)
    )
  );

  const [schools, approvedBooths, activeRsvps] = await Promise.all([
    fetchSchoolsByIdsRepo(hostSchoolIds),
    fetchApprovedBoothsByEventIdsRepo(eventIds),
    fetchActiveRsvpsByEventIdsRepo(eventIds),
  ]);

  const schoolsMap = new Map<number, RawSchoolRow>(
    schools.map((s) => [Number(s.school_id), s])
  );

  const boothCountMap = new Map<number, number>();
  for (const b of approvedBooths) {
    const eid = Number(b.event_id);
    boothCountMap.set(eid, (boothCountMap.get(eid) ?? 0) + 1);
  }

  const rsvpCountMap = new Map<number, number>();
  for (const r of activeRsvps) {
    const eid = Number(r.event_id);
    rsvpCountMap.set(eid, (rsvpCountMap.get(eid) ?? 0) + 1);
  }

  let myRsvps = 0;
  let invitedPending = 0;
  let liveNow = 0;

  const events: FreelancerCareerFairHubItem[] = eligibleRaw.map((ev) => {
    const eid = Number(ev.event_id);
    const status = normalizeEventStatus(ev.event_status);
    const rsvp = mapRsvp(rsvpByEventId.get(eid));
    const registeredCount = rsvpCountMap.get(eid) ?? 0;
    const maxAttendees =
      typeof ev.max_attendees === "number" && ev.max_attendees > 0
        ? ev.max_attendees
        : null;
    const spotsRemaining =
      maxAttendees !== null ? Math.max(0, maxAttendees - registeredCount) : null;

    if (rsvp && (rsvp.rsvp_status === "REGISTERED" || rsvp.rsvp_status === "ATTENDED")) {
      myRsvps++;
    } else if (
      rsvp?.rsvp_status === "INVITED" &&
      status !== "COMPLETED" &&
      status !== "CANCELLED"
    ) {
      invitedPending++;
    }
    if (status === "LIVE") liveNow++;

    return {
      event_id: eid,
      slug: String(ev.slug ?? eid),
      title: String(ev.title ?? "Career Fair"),
      summary: stripHtml(ev.description),
      access_scope: normalizeScope(ev.access_scope),
      event_format: normalizeFormat(ev.event_format),
      venue_address: ev.venue_address ?? null,
      registration_opens_at: String(ev.registration_opens_at ?? ""),
      starts_at: String(ev.starts_at ?? ""),
      ends_at: String(ev.ends_at ?? ""),
      timezone: ev.timezone?.trim() || timeZone,
      event_status: status,
      cancel_reason: ev.cancel_reason ?? null,
      max_booths: ev.max_booths ?? null,
      max_attendees: maxAttendees,
      host: buildHostInfo(ev, schoolsMap),
      rsvp,
      confirmedBoothCount: boothCountMap.get(eid) ?? 0,
      registeredCount,
      spotsRemaining,
    };
  });

  events.sort((a, b) => {
    const rankDiff = statusSortRank(a.event_status) - statusSortRank(b.event_status);
    if (rankDiff !== 0) return rankDiff;
    if (a.event_status === "COMPLETED" || a.event_status === "CANCELLED") {
      return b.starts_at.localeCompare(a.starts_at);
    }
    return a.starts_at.localeCompare(b.starts_at);
  });

  return {
    timeZone,
    summary: {
      totalEligible: events.length,
      myRsvps,
      invitedPending,
      liveNow,
    },
    events,
  };
}

/**
 * Loads the full Event Lobby for a specific career fair, including gated links
 * and verified employer booths with read-only active job previews.
 */
export async function getFreelancerCareerFairLobby(
  userId: number,
  eventId: number
): Promise<FreelancerCareerFairLobbyResponse> {
  const [rawEvent, timeZone, existingRsvp, affiliations] = await Promise.all([
    fetchEventByIdRepo(eventId),
    fetchGeneralTimeZoneRepo(),
    fetchRsvpForEventAndUserRepo(eventId, userId),
    fetchUserSchoolAffiliationsRepo(userId),
  ]);

  if (!rawEvent) {
    throw new FreelancerCareerFairError(404, "Career fair event not found.");
  }

  const eventStatus = normalizeEventStatus(rawEvent.event_status);
  if (eventStatus === "DRAFT") {
    throw new FreelancerCareerFairError(404, "Career fair event not found.");
  }

  const accessScope = normalizeScope(rawEvent.access_scope);
  const hostSchoolId = rawEvent.host_school_id ? Number(rawEvent.host_school_id) : null;
  const isAffiliated =
    hostSchoolId !== null &&
    affiliations.some((a) => Number(a.school_id) === hostSchoolId);

  if (accessScope === "INSTITUTION_EXCLUSIVE" && !existingRsvp && !isAffiliated) {
    throw new FreelancerCareerFairError(
      403,
      "This career fair is exclusive to enrolled or alumni students of the host institution."
    );
  }

  const [schools, approvedBooths, activeRsvps] = await Promise.all([
    hostSchoolId ? fetchSchoolsByIdsRepo([hostSchoolId]) : Promise.resolve([]),
    fetchApprovedBoothsByEventIdsRepo([eventId]),
    fetchActiveRsvpsByEventIdsRepo([eventId]),
  ]);

  const schoolsMap = new Map<number, RawSchoolRow>(
    schools.map((s) => [Number(s.school_id), s])
  );
  const companyIds = Array.from(
    new Set(approvedBooths.map((b) => Number(b.company_id)).filter((id) => id > 0))
  );

  const [companies, activeJobs] = await Promise.all([
    fetchCompaniesByIdsRepo(companyIds),
    fetchActiveJobsByCompanyIdsRepo(companyIds),
  ]);

  const companyMap = new Map(companies.map((c) => [Number(c.company_id), c]));
  const jobsByCompany = new Map<number, FreelancerBoothJobPreview[]>();
  for (const j of activeJobs) {
    const cid = Number(j.company_id);
    const list = jobsByCompany.get(cid) ?? [];
    list.push({
      job_id: Number(j.job_id),
      job_title: String(j.job_title ?? ""),
      job_type: String(j.job_type ?? ""),
      work_arrangement: String(j.work_arrangement ?? ""),
      job_location: String(j.job_location ?? ""),
      job_department: j.job_department ?? null,
      experience_level: j.experience_level ?? null,
      number_of_openings: Number(j.number_of_openings ?? 1),
      salary_type: String(j.salary_type ?? ""),
      salary_min: j.salary_min !== null && j.salary_min !== undefined ? Number(j.salary_min) : null,
      salary_max: j.salary_max !== null && j.salary_max !== undefined ? Number(j.salary_max) : null,
      salary_negotiable: j.salary_negotiable === 1 || j.salary_negotiable === true,
      currency: String(j.currency ?? "PHP"),
    });
    jobsByCompany.set(cid, list);
  }

  const rsvp = mapRsvp(existingRsvp);
  const linksUnlocked =
    rsvp?.rsvp_status === "REGISTERED" || rsvp?.rsvp_status === "ATTENDED";

  const booths: FreelancerLobbyBoothCard[] = [];
  for (const b of approvedBooths) {
    const company = companyMap.get(Number(b.company_id));
    if (!company) continue;
    const isActive = company.is_active === 1 || company.is_active === true;
    if (company.verification_status !== "VERIFIED" || !isActive) continue;

    const cid = Number(company.company_id);
    const companyJobs = jobsByCompany.get(cid) ?? [];

    booths.push({
      booth_id: Number(b.booth_id),
      company_id: cid,
      booth_title: String(b.booth_title ?? company.company_name),
      booth_description: b.booth_description ?? null,
      meeting_format: normalizeBoothFormat(b.meeting_format),
      queue_mode: String(b.queue_mode ?? "TIME_SLOTTED"),
      external_meeting_url: linksUnlocked ? b.external_meeting_url ?? null : null,
      onsite_booth_location: b.onsite_booth_location ?? null,
      booth_status: String(b.booth_status ?? "APPROVED"),
      company: {
        company_id: cid,
        company_name: String(company.company_name ?? ""),
        company_logo: normalizeAssetUrl(company.company_logo),
        company_city: company.company_city ?? null,
        company_province: company.company_province ?? null,
        company_description: stripHtml(company.company_description),
        company_website: company.company_website ?? null,
      },
      activeJobs: companyJobs,
      activeJobsCount: companyJobs.length,
    });
  }

  const registeredCount = activeRsvps.length;
  const maxAttendees =
    typeof rawEvent.max_attendees === "number" && rawEvent.max_attendees > 0
      ? rawEvent.max_attendees
      : null;
  const spotsRemaining =
    maxAttendees !== null ? Math.max(0, maxAttendees - registeredCount) : null;

  const isRegisteredOrAttended =
    rsvp?.rsvp_status === "REGISTERED" || rsvp?.rsvp_status === "ATTENDED";
  const hasCapacity = spotsRemaining === null || spotsRemaining > 0;
  const isRegisterable = REGISTERABLE_STATUSES.has(eventStatus);

  return {
    timeZone,
    event: {
      event_id: Number(rawEvent.event_id),
      slug: String(rawEvent.slug ?? rawEvent.event_id),
      title: String(rawEvent.title ?? "Career Fair"),
      description: stripHtml(rawEvent.description),
      access_scope: accessScope,
      event_format: normalizeFormat(rawEvent.event_format),
      venue_address: rawEvent.venue_address ?? null,
      meeting_url: linksUnlocked ? rawEvent.meeting_url ?? null : null,
      external_registration_url: linksUnlocked
        ? rawEvent.external_registration_url ?? null
        : null,
      registration_opens_at: String(rawEvent.registration_opens_at ?? ""),
      starts_at: String(rawEvent.starts_at ?? ""),
      ends_at: String(rawEvent.ends_at ?? ""),
      timezone: rawEvent.timezone?.trim() || timeZone,
      event_status: eventStatus,
      cancel_reason: rawEvent.cancel_reason ?? null,
      max_booths: rawEvent.max_booths ?? null,
      max_attendees: maxAttendees,
    },
    host: buildHostInfo(rawEvent, schoolsMap),
    rsvp,
    confirmedBoothCount: booths.length,
    registeredCount,
    spotsRemaining,
    canRegister: isRegisterable && !isRegisteredOrAttended && hasCapacity,
    canCheckIn:
      eventStatus === "LIVE" &&
      rsvp?.rsvp_status !== "ATTENDED" &&
      (rsvp?.rsvp_status === "REGISTERED" || hasCapacity),
    canCancelRsvp: isRegisterable && rsvp?.rsvp_status === "REGISTERED",
    linksUnlocked,
    booths,
  };
}

/**
 * Handles attendee RSVP confirmation (`register`), cancellation (`cancel`), and live event check-in (`check_in`).
 */
export async function respondToFreelancerCareerFairRsvp(
  userId: number,
  eventId: number,
  action: "register" | "cancel" | "check_in"
): Promise<FreelancerCareerFairLobbyResponse> {
  const lobby = await getFreelancerCareerFairLobby(userId, eventId);
  const { event, rsvp, spotsRemaining, host } = lobby;
  const nowPH = nowDbManila();

  if (action === "cancel") {
    if (!REGISTERABLE_STATUSES.has(event.event_status)) {
      throw new FreelancerCareerFairError(
        400,
        `RSVP cannot be cancelled while the event is ${event.event_status.toLowerCase()}.`
      );
    }
    if (!rsvp) {
      throw new FreelancerCareerFairError(404, "No RSVP record found to cancel.");
    }
    if (rsvp.rsvp_status === "ATTENDED") {
      throw new FreelancerCareerFairError(
        400,
        "Cannot cancel an RSVP after you have already checked in."
      );
    }
    await updateRsvpRepo(rsvp.rsvp_id, { rsvp_status: "CANCELLED" });
    return getFreelancerCareerFairLobby(userId, eventId);
  }

  if (action === "check_in") {
    if (event.event_status !== "LIVE") {
      throw new FreelancerCareerFairError(
        400,
        "Live check-in is only available while the career fair is live."
      );
    }
    if (rsvp?.rsvp_status === "ATTENDED") {
      return lobby;
    }
    if (
      rsvp?.rsvp_status !== "REGISTERED" &&
      spotsRemaining !== null &&
      spotsRemaining <= 0
    ) {
      throw new FreelancerCareerFairError(
        409,
        "This career fair has reached its maximum attendee capacity."
      );
    }

    if (rsvp) {
      await updateRsvpRepo(rsvp.rsvp_id, {
        rsvp_status: "ATTENDED",
        registered_at: rsvp.registered_at ?? nowPH,
        first_checked_in_at: rsvp.first_checked_in_at ?? nowPH,
      });
    } else {
      const affiliations = host.schoolId
        ? await fetchUserSchoolAffiliationsRepo(userId)
        : [];
      const studentId =
        affiliations.find((a) => Number(a.school_id) === host.schoolId)?.student_id ??
        null;
      await createRsvpRepo({
        event_id: eventId,
        student_id: studentId,
        user_id: userId,
        rsvp_status: "ATTENDED",
        invited_at: null,
        registered_at: nowPH,
        first_checked_in_at: nowPH,
        created_at: nowPH,
      });
    }
    return getFreelancerCareerFairLobby(userId, eventId);
  }

  // action === "register"
  if (!REGISTERABLE_STATUSES.has(event.event_status)) {
    throw new FreelancerCareerFairError(
      400,
      `Registration is closed while the event is ${event.event_status.toLowerCase()}.`
    );
  }
  if (rsvp && (rsvp.rsvp_status === "REGISTERED" || rsvp.rsvp_status === "ATTENDED")) {
    return lobby;
  }
  if (spotsRemaining !== null && spotsRemaining <= 0) {
    throw new FreelancerCareerFairError(
      409,
      "This career fair has reached its maximum attendee capacity."
    );
  }

  if (rsvp) {
    await updateRsvpRepo(rsvp.rsvp_id, {
      rsvp_status: "REGISTERED",
      registered_at: nowPH,
    });
  } else {
    const affiliations = host.schoolId
      ? await fetchUserSchoolAffiliationsRepo(userId)
      : [];
    const studentId =
      affiliations.find((a) => Number(a.school_id) === host.schoolId)?.student_id ??
      null;
    await createRsvpRepo({
      event_id: eventId,
      student_id: studentId,
      user_id: userId,
      rsvp_status: "REGISTERED",
      invited_at: null,
      registered_at: nowPH,
      first_checked_in_at: null,
      created_at: nowPH,
    });
  }

  return getFreelancerCareerFairLobby(userId, eventId);
}
