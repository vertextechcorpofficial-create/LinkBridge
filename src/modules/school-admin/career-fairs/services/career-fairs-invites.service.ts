// src/modules/school-admin/career-fairs/services/career-fairs-invites.service.ts
import { randomBytes } from "node:crypto";
import { formatInterviewDateTime, nowDbManila } from "@/lib/datetime";
import { createEmployerNotification } from "@/lib/notifications/services/employer-notifications";
import { createFreelancerNotification } from "@/lib/notifications/services/freelancer-notifications";
import type {
  CareerFairBoothItem,
  CareerFairBoothStatus,
  CareerFairEmployerInviteItem,
  CareerFairEmployerInviteStatus,
  CareerFairMeetingFormat,
  CareerFairQueueMode,
  CohortGroupSummary,
  StudentCohortOverview,
  VerifiedEmployerCandidate,
} from "../types/career-fairs.types";
import type {
  DispatchStudentCohortInvitesInput,
  InviteEmployersToEventInput,
  ReviewEmployerBoothInput,
} from "../types/career-fairs.schema";
import {
  assertRsvpIdentityInvariant,
  buildEventTurnoutSummary,
  evaluateEmployerEligibilityGate,
  filterEligibleCohortStudents,
  resolvePrimaryCompanyContactUserId,
  validateHostBoothTransition,
} from "./career-fairs.helpers";
import {
  fetchActiveSchoolCoursesForCohortsRepo,
  fetchBoothByIdRepo,
  fetchBoothsForEventRepo,
  fetchEmployerInviteByIdRepo,
  fetchEmployerInvitesForEventRepo,
  fetchRsvpsForEventRepo,
  fetchSchoolStudentRosterForCohortsRepo,
  insertEmployerInvitesRepo,
  insertRsvpInvitesBatchRepo,
  updateBoothRepo,
  updateEmployerInviteRepo,
} from "./career-fairs.repo";
import {
  fetchActiveJobsSummaryByCompanyIdsRepo,
  fetchCompaniesByIdsRepo,
  fetchCompanyUsersByCompanyIdsRepo,
  fetchVerifiedActiveCompaniesRepo,
} from "./career-fairs-employers.repo";
import { CareerFairAppError, getOwnedSchoolCareerFair, resolveSchoolAdminContext } from "./career-fairs.service";

/**
 * Searches verified, active partner companies that have >= 1 `ACTIVE` job posting,
 * annotating any existing booth status for the selected `eventId`.
 */
export async function searchEligibleEmployersForEvent(
  userId: number,
  options: { eventId?: number; search?: string }
): Promise<VerifiedEmployerCandidate[]> {
  await resolveSchoolAdminContext(userId);

  const companies = await fetchVerifiedActiveCompaniesRepo(options.search);
  if (companies.length === 0) return [];

  const companyIds = companies.map((c) => c.company_id);
  const [jobsSummaryMap, existingBooths, existingInvites] = await Promise.all([
    fetchActiveJobsSummaryByCompanyIdsRepo(companyIds),
    options.eventId ? fetchBoothsForEventRepo(options.eventId) : Promise.resolve([]),
    options.eventId ? fetchEmployerInvitesForEventRepo(options.eventId) : Promise.resolve([]),
  ]);

  const boothStatusByCompany = new Map<number, CareerFairBoothStatus>();
  for (const inv of existingInvites) {
    const cid = Number(inv.company_id);
    const invStatus = String(inv.invite_status ?? "").toUpperCase();
    if (Number.isSafeInteger(cid) && cid > 0 && invStatus === "PENDING") {
      boothStatusByCompany.set(cid, "INVITED");
    }
  }
  for (const b of existingBooths) {
    const cid = Number(b.company_id);
    if (Number.isSafeInteger(cid) && cid > 0) {
      boothStatusByCompany.set(cid, String(b.booth_status ?? "INVITED") as CareerFairBoothStatus);
    }
  }

  const eligible: VerifiedEmployerCandidate[] = [];
  for (const comp of companies) {
    const jobsSummary = jobsSummaryMap.get(comp.company_id) ?? { count: 0, sampleTitles: [] };
    const gate = evaluateEmployerEligibilityGate({
      verification_status: comp.verification_status,
      is_active: comp.is_active,
      active_jobs_count: jobsSummary.count,
    });
    if (!gate.eligible) continue;

    eligible.push({
      company_id: comp.company_id,
      company_name: comp.company_name,
      company_code: comp.company_code,
      company_logo: comp.company_logo,
      company_city: comp.company_city,
      company_province: comp.company_province,
      company_email: comp.company_email,
      verification_status: comp.verification_status,
      is_active: Boolean(comp.is_active),
      active_jobs_count: jobsSummary.count,
      sample_job_titles: jobsSummary.sampleTitles,
      existing_booth_status: boothStatusByCompany.get(comp.company_id) ?? null,
    });
  }

  return eligible;
}

/**
 * Lists all employer booths/invitations for an event owned by the School Admin's school.
 */
export async function listEventEmployerBooths(
  userId: number,
  eventId: number
): Promise<CareerFairBoothItem[]> {
  await getOwnedSchoolCareerFair(userId, eventId);
  const rawBooths = await fetchBoothsForEventRepo(eventId);
  if (rawBooths.length === 0) return [];

  const companyIds = Array.from(
    new Set(
      rawBooths
        .map((b) => Number(b.company_id))
        .filter((cid) => Number.isSafeInteger(cid) && cid > 0)
    )
  );

  const [companiesMap, jobsSummaryMap] = await Promise.all([
    fetchCompaniesByIdsRepo(companyIds),
    fetchActiveJobsSummaryByCompanyIdsRepo(companyIds),
  ]);

  return rawBooths.map((row) => {
    const cid = Number(row.company_id);
    const comp = companiesMap.get(cid);
    const jobs = jobsSummaryMap.get(cid);

    return {
      booth_id: Number(row.booth_id),
      event_id: Number(row.event_id),
      company_id: cid,
      booth_title: String(row.booth_title || comp?.company_name || `Company #${cid}`),
      booth_description: typeof row.booth_description === "string" ? row.booth_description : null,
      queue_mode: (row.queue_mode as CareerFairQueueMode) || "TIME_SLOTTED",
      meeting_format: (row.meeting_format as CareerFairMeetingFormat) || "ONLINE",
      external_meeting_url:
        typeof row.external_meeting_url === "string" ? row.external_meeting_url : null,
      onsite_booth_location:
        typeof row.onsite_booth_location === "string" ? row.onsite_booth_location : null,
      booth_status: (row.booth_status as CareerFairBoothStatus) || "INVITED",
      invitation_note: typeof row.invitation_note === "string" ? row.invitation_note : null,
      review_remarks: typeof row.review_remarks === "string" ? row.review_remarks : null,
      withdrawal_reason: typeof row.withdrawal_reason === "string" ? row.withdrawal_reason : null,
      invited_by_user_id: row.invited_by_user_id ? Number(row.invited_by_user_id) : null,
      approved_by_user_id: row.approved_by_user_id ? Number(row.approved_by_user_id) : null,
      responded_at: typeof row.responded_at === "string" ? row.responded_at : null,
      created_at: String(row.created_at ?? ""),
      updated_at: String(row.updated_at ?? ""),
      company_name: comp?.company_name ?? `Company #${cid}`,
      company_logo: comp?.company_logo ?? null,
      company_city: comp?.company_city ?? null,
      company_province: comp?.company_province ?? null,
      company_verification_status: comp?.verification_status ?? "UNKNOWN",
      company_is_active: Boolean(comp?.is_active),
      active_jobs_count: jobs?.count ?? 0,
    };
  });
}

/**
 * Lists all employer booth invitations (`vs_career_fair_employer_invite`) for an event.
 */
export async function listEventEmployerInvites(
  userId: number,
  eventId: number
): Promise<CareerFairEmployerInviteItem[]> {
  await getOwnedSchoolCareerFair(userId, eventId);
  const rawInvites = await fetchEmployerInvitesForEventRepo(eventId);
  if (rawInvites.length === 0) return [];

  const companyIds = Array.from(
    new Set(
      rawInvites
        .map((r) => Number(r.company_id))
        .filter((cid) => Number.isSafeInteger(cid) && cid > 0)
    )
  );

  const [companiesMap, jobsSummaryMap] = await Promise.all([
    fetchCompaniesByIdsRepo(companyIds),
    fetchActiveJobsSummaryByCompanyIdsRepo(companyIds),
  ]);

  return rawInvites.map((row) => {
    const cid = Number(row.company_id);
    const comp = companiesMap.get(cid);
    const jobs = jobsSummaryMap.get(cid);

    return {
      invite_id: Number(row.invite_id),
      event_id: Number(row.event_id),
      company_id: cid,
      invite_token: String(row.invite_token ?? ""),
      invitation_note: typeof row.invitation_note === "string" ? row.invitation_note : null,
      meeting_format: (row.meeting_format as CareerFairMeetingFormat) || "ONLINE",
      queue_mode: (row.queue_mode as CareerFairQueueMode) || "TIME_SLOTTED",
      invite_status: (row.invite_status as CareerFairEmployerInviteStatus) || "PENDING",
      invited_by_user_id: row.invited_by_user_id ? Number(row.invited_by_user_id) : null,
      responded_by_user_id: row.responded_by_user_id ? Number(row.responded_by_user_id) : null,
      responded_at: typeof row.responded_at === "string" ? row.responded_at : null,
      decline_reason: typeof row.decline_reason === "string" ? row.decline_reason : null,
      booth_id: row.booth_id ? Number(row.booth_id) : null,
      created_at: String(row.created_at ?? ""),
      updated_at: String(row.updated_at ?? ""),
      company_name: comp?.company_name ?? `Company #${cid}`,
      company_logo: comp?.company_logo ?? null,
      company_city: comp?.company_city ?? null,
      company_province: comp?.company_province ?? null,
      active_jobs_count: jobs?.count ?? 0,
    };
  });
}

/**
 * Invites one or more verified companies (with >= 1 ACTIVE job) by creating `vs_career_fair_employer_invite`
 * rows (`PENDING`) and sending an in-app notification with a confirmation link.
 * A `vs_career_fair_booth` record is ONLY created once the employer confirms the invite.
 */
export async function inviteEmployersToEvent(
  userId: number,
  eventId: number,
  input: InviteEmployersToEventInput
): Promise<{
  invitedCount: number;
  invites: CareerFairEmployerInviteItem[];
  booths: CareerFairBoothItem[];
}> {
  const { schoolGate, event } = await getOwnedSchoolCareerFair(userId, eventId);
  if (!schoolGate.canManageEvents) {
    throw new CareerFairAppError(403, schoolGate.gateReason ?? "School verification required.");
  }

  if (event.event_status === "COMPLETED" || event.event_status === "CANCELLED") {
    throw new CareerFairAppError(
      400,
      `Cannot invite employers to a ${event.event_status.toLowerCase()} career fair.`
    );
  }

  const [companiesMap, jobsSummaryMap, existingBooths, existingInvites, companyUsersMap] =
    await Promise.all([
      fetchCompaniesByIdsRepo(input.company_ids),
      fetchActiveJobsSummaryByCompanyIdsRepo(input.company_ids),
      fetchBoothsForEventRepo(eventId),
      fetchEmployerInvitesForEventRepo(eventId),
      fetchCompanyUsersByCompanyIdsRepo(input.company_ids),
    ]);

  const existingBoothCompanySet = new Set(existingBooths.map((b) => Number(b.company_id)));
  const existingInviteByCompany = new Map<number, Record<string, unknown>>();
  for (const inv of existingInvites) {
    existingInviteByCompany.set(Number(inv.company_id), inv);
  }

  for (const cid of input.company_ids) {
    if (existingBoothCompanySet.has(cid)) {
      const compName = companiesMap.get(cid)?.company_name ?? `Company #${cid}`;
      throw new CareerFairAppError(
        409,
        `${compName} already has a confirmed booth record for this event.`
      );
    }

    const prevInv = existingInviteByCompany.get(cid);
    if (prevInv && String(prevInv.invite_status ?? "").toUpperCase() === "PENDING") {
      const compName = companiesMap.get(cid)?.company_name ?? `Company #${cid}`;
      throw new CareerFairAppError(
        409,
        `${compName} already has a pending invitation for this event.`
      );
    }

    const comp = companiesMap.get(cid);
    if (!comp) {
      throw new CareerFairAppError(404, `Company #${cid} not found.`);
    }

    const gate = evaluateEmployerEligibilityGate({
      verification_status: comp.verification_status,
      is_active: comp.is_active,
      active_jobs_count: jobsSummaryMap.get(cid)?.count ?? 0,
    });
    if (!gate.eligible) {
      throw new CareerFairAppError(400, `${comp.company_name}: ${gate.reason}`);
    }
  }

  const nowPH = nowDbManila();
  const note = input.invitation_note?.trim() || null;

  const toInsert: Array<Record<string, unknown>> = [];
  const tokenByCompanyId = new Map<number, string>();

  for (const cid of input.company_ids) {
    const token = randomBytes(24).toString("hex");
    tokenByCompanyId.set(cid, token);
    const prevInv = existingInviteByCompany.get(cid);

    if (prevInv) {
      // Re-invite a previously declined/revoked company by refreshing its unique (event_id, company_id) row
      await updateEmployerInviteRepo(Number(prevInv.invite_id), {
        invite_token: token,
        invitation_note: note,
        meeting_format: input.meeting_format,
        queue_mode: input.queue_mode,
        invite_status: "PENDING",
        invited_by_user_id: userId,
        responded_by_user_id: null,
        responded_at: null,
        decline_reason: null,
        booth_id: null,
        updated_at: nowPH,
      });
    } else {
      toInsert.push({
        event_id: eventId,
        company_id: cid,
        invite_token: token,
        invitation_note: note,
        meeting_format: input.meeting_format,
        queue_mode: input.queue_mode,
        invite_status: "PENDING",
        invited_by_user_id: userId,
        responded_by_user_id: null,
        responded_at: null,
        decline_reason: null,
        booth_id: null,
        created_at: nowPH,
        updated_at: nowPH,
      });
    }
  }

  if (toInsert.length > 0) {
    await insertEmployerInvitesRepo(toInsert);
  }

  const formattedStart = formatInterviewDateTime(event.starts_at, {
    timeZone: event.timezone,
    includeTimeZoneLabel: false,
  });

  await Promise.allSettled(
    input.company_ids.map(async (cid) => {
      const comp = companiesMap.get(cid);
      const token = tokenByCompanyId.get(cid);
      const recipientId = resolvePrimaryCompanyContactUserId(
        companyUsersMap.get(cid) ?? [],
        comp?.created_by_user_id
      );
      if (!recipientId || !token) return;

      await createEmployerNotification({
        recipient_user_id: recipientId,
        event_type: "CAREER_FAIR_BOOTH_INVITE",
        entity_type: "CAREER_FAIR_EVENT",
        entity_id: eventId,
        category: "INTERVIEWS",
        title: `Booth Invitation: ${event.title}`,
        message: `${schoolGate.schoolName} invited ${comp?.company_name ?? "your company"} to host a booth on ${formattedStart}. Click to confirm or decline.`,
        action_url: `/linkbridge/client/career-fairs/invites/${token}`,
        payload: {
          event_id: eventId,
          invite_token: token,
          school_name: schoolGate.schoolName,
          invitation_note: note,
        },
      });
    })
  );

  const [invites, booths] = await Promise.all([
    listEventEmployerInvites(userId, eventId),
    listEventEmployerBooths(userId, eventId),
  ]);
  return { invitedCount: input.company_ids.length, invites, booths };
}

/**
 * Revokes a `PENDING` employer invitation so the link can no longer be accepted.
 */
export async function revokeEventEmployerInvite(
  userId: number,
  eventId: number,
  inviteId: number
): Promise<CareerFairEmployerInviteItem[]> {
  const { schoolGate } = await getOwnedSchoolCareerFair(userId, eventId);
  if (!schoolGate.canManageEvents) {
    throw new CareerFairAppError(403, schoolGate.gateReason ?? "School verification required.");
  }

  const invite = await fetchEmployerInviteByIdRepo(inviteId);
  if (!invite || Number(invite.event_id) !== eventId) {
    throw new CareerFairAppError(404, "Employer invitation not found for this event.");
  }

  if (String(invite.invite_status ?? "").toUpperCase() !== "PENDING") {
    throw new CareerFairAppError(400, "Only pending invitations can be revoked.");
  }

  await updateEmployerInviteRepo(inviteId, {
    invite_status: "REVOKED",
    updated_at: nowDbManila(),
  });

  return listEventEmployerInvites(userId, eventId);
}

/**
 * Approves a booth (re-checking Employer Gate & `max_booths`), updates onsite location, or marks withdrawn.
 */
export async function reviewEventEmployerBooth(
  userId: number,
  eventId: number,
  boothId: number,
  input: ReviewEmployerBoothInput
): Promise<CareerFairBoothItem[]> {
  const { schoolGate, event } = await getOwnedSchoolCareerFair(userId, eventId);
  if (!schoolGate.canManageEvents) {
    throw new CareerFairAppError(403, schoolGate.gateReason ?? "School verification required.");
  }

  if (event.event_status === "COMPLETED" || event.event_status === "CANCELLED") {
    throw new CareerFairAppError(
      400,
      `Cannot modify booths on a ${event.event_status.toLowerCase()} career fair.`
    );
  }

  const booth = await fetchBoothByIdRepo(boothId);
  if (!booth || Number(booth.event_id) !== eventId) {
    throw new CareerFairAppError(404, "Employer booth record not found for this event.");
  }

  const nowPH = nowDbManila();
  const companyId = Number(booth.company_id);

  if (input.action === "update_location") {
    await updateBoothRepo(boothId, {
      onsite_booth_location: input.onsite_booth_location?.trim() || null,
      review_remarks:
        input.review_remarks !== undefined
          ? input.review_remarks?.trim() || null
          : booth.review_remarks ?? null,
      updated_at: nowPH,
    });
    return listEventEmployerBooths(userId, eventId);
  }

  const targetStatus = input.action === "approve" ? "APPROVED" : "WITHDRAWN";
  const approvedOrActiveCount = event.turnout.approvedBooths + event.turnout.activeBooths;

  const transitionCheck = validateHostBoothTransition(
    String(booth.booth_status ?? "INVITED") as CareerFairBoothStatus,
    targetStatus,
    { approvedOrActiveCount, maxBooths: event.max_booths }
  );
  if (!transitionCheck.ok) {
    throw new CareerFairAppError(transitionCheck.status, transitionCheck.error);
  }

  const [companiesMap, jobsSummaryMap, companyUsersMap] = await Promise.all([
    fetchCompaniesByIdsRepo([companyId]),
    fetchActiveJobsSummaryByCompanyIdsRepo([companyId]),
    fetchCompanyUsersByCompanyIdsRepo([companyId]),
  ]);

  const comp = companiesMap.get(companyId);

  if (targetStatus === "APPROVED") {
    const gate = evaluateEmployerEligibilityGate({
      verification_status: comp?.verification_status,
      is_active: comp?.is_active,
      active_jobs_count: jobsSummaryMap.get(companyId)?.count ?? 0,
    });
    if (!gate.eligible) {
      throw new CareerFairAppError(
        400,
        `Cannot approve ${comp?.company_name ?? "company"}: ${gate.reason}`
      );
    }
  }

  const patchPayload: Record<string, unknown> = {
    booth_status: targetStatus,
    updated_at: nowPH,
  };

  if (targetStatus === "APPROVED") {
    patchPayload.approved_by_user_id = userId;
    if (input.onsite_booth_location !== undefined) {
      patchPayload.onsite_booth_location = input.onsite_booth_location?.trim() || null;
    }
    if (input.review_remarks !== undefined) {
      patchPayload.review_remarks = input.review_remarks?.trim() || null;
    }
  } else {
    patchPayload.withdrawal_reason = input.withdrawal_reason?.trim() || null;
    if (input.review_remarks !== undefined) {
      patchPayload.review_remarks = input.review_remarks?.trim() || null;
    }
  }

  await updateBoothRepo(boothId, patchPayload);

  const recipientId = resolvePrimaryCompanyContactUserId(
    companyUsersMap.get(companyId) ?? [],
    comp?.created_by_user_id
  );
  if (recipientId) {
    await createEmployerNotification({
      recipient_user_id: recipientId,
      event_type:
        targetStatus === "APPROVED"
          ? "CAREER_FAIR_BOOTH_APPROVED"
          : "CAREER_FAIR_BOOTH_WITHDRAWN",
      entity_type: "CAREER_FAIR_BOOTH",
      entity_id: boothId,
      category: "INTERVIEWS",
      title:
        targetStatus === "APPROVED"
          ? `Booth Approved: ${event.title}`
          : `Booth Withdrawn: ${event.title}`,
      message:
        targetStatus === "APPROVED"
          ? `${schoolGate.schoolName} approved your booth for "${event.title}".`
          : `${schoolGate.schoolName} marked your booth as withdrawn for "${event.title}".${
              input.withdrawal_reason ? ` Reason: ${input.withdrawal_reason.trim()}` : ""
            }`,
      action_url: "/linkbridge/client/dashboard",
      payload: { event_id: eventId, booth_id: boothId, status: targetStatus },
    }).catch(() => null);
  }

  return listEventEmployerBooths(userId, eventId);
}

/**
 * Previews eligible registered school students matching cohort filters (defaulting to the event's targets).
 */
export async function getEventStudentCohortOverview(
  userId: number,
  eventId: number,
  overrideFilter?: DispatchStudentCohortInvitesInput
): Promise<StudentCohortOverview> {
  const { schoolGate, event } = await getOwnedSchoolCareerFair(userId, eventId);
  const [roster, courses, rsvps] = await Promise.all([
    fetchSchoolStudentRosterForCohortsRepo(schoolGate.schoolId),
    fetchActiveSchoolCoursesForCohortsRepo(schoolGate.schoolId),
    fetchRsvpsForEventRepo(eventId),
  ]);

  const yearsSet = new Set<string>();
  for (const s of roster) {
    if (typeof s.school_year === "string" && s.school_year.trim()) {
      yearsSet.add(s.school_year.trim());
    }
  }

  const effectiveCourses =
    overrideFilter?.course_ids !== undefined
      ? overrideFilter.course_ids
      : event.target_course_ids;
  const effectiveYears =
    overrideFilter?.school_years !== undefined
      ? overrideFilter.school_years
      : event.target_school_years;
  const effectiveAlumni =
    overrideFilter?.include_alumni !== undefined
      ? overrideFilter.include_alumni
      : event.include_alumni;

  const { eligibleRegistered, skippedUnregisteredCount } = filterEligibleCohortStudents(roster, {
    courseIds: effectiveCourses,
    schoolYears: effectiveYears,
    includeAlumni: effectiveAlumni,
  });

  const rsvpByStudentId = new Map<number, (typeof rsvps)[number]>();
  const rsvpByUserId = new Map<number, (typeof rsvps)[number]>();
  for (const r of rsvps) {
    if (r.student_id) rsvpByStudentId.set(Number(r.student_id), r);
    if (r.user_id) rsvpByUserId.set(Number(r.user_id), r);
  }

  let alreadyCount = 0;
  const groups = new Map<string, CohortGroupSummary>();
  for (const st of eligibleRegistered) {
    const existing =
      rsvpByStudentId.get(st.student_id) ?? rsvpByUserId.get(st.registered_user_id) ?? null;
    if (existing) alreadyCount++;

    const courseName = st.course_name ?? "General / Unassigned Program";
    const schoolYear = st.school_year ?? "Unspecified Year";
    const key = `${st.school_course_id ?? 0}::${schoolYear}`;
    const group =
      groups.get(key) ??
      {
        group_key: key,
        course_id: st.school_course_id,
        course_name: courseName,
        school_year: schoolYear,
        eligible_count: 0,
        alumni_count: 0,
        invited_count: 0,
        registered_count: 0,
        attended_count: 0,
        uninvited_count: 0,
      };

    group.eligible_count += 1;
    if (st.is_alumni) group.alumni_count += 1;
    const status = existing?.rsvp_status ?? null;
    if (status === "INVITED") group.invited_count += 1;
    else if (status === "REGISTERED") group.registered_count += 1;
    else if (status === "ATTENDED") group.attended_count += 1;
    if (!existing) group.uninvited_count += 1;
    groups.set(key, group);
  }

  const cohortBreakdown = Array.from(groups.values()).sort(
    (a, b) =>
      a.course_name.localeCompare(b.course_name) ||
      b.school_year.localeCompare(a.school_year)
  );

  const summary = buildEventTurnoutSummary([], rsvps);

  return {
    eligibleRegisteredCount: eligibleRegistered.length,
    alreadyInvitedOrRegisteredCount: alreadyCount,
    newlyInvitableCount: Math.max(0, eligibleRegistered.length - alreadyCount),
    skippedUnregisteredCount,
    availableCourses: courses,
    availableSchoolYears: Array.from(yearsSet).sort().reverse(),
    turnout: {
      totalStudentRecords: summary.totalStudentRecords,
      invitedStudents: summary.invitedStudents,
      registeredStudents: summary.registeredStudents,
      attendedStudents: summary.attendedStudents,
      cancelledStudents: summary.cancelledStudents,
    },
    cohortBreakdown,
  };
}

/**
 * Idempotently invites registered school students matching cohort filters and sends in-app notifications.
 */
export async function dispatchEventStudentCohortInvites(
  userId: number,
  eventId: number,
  input: DispatchStudentCohortInvitesInput
): Promise<{
  newlyInvitedCount: number;
  skippedAlreadyInvitedCount: number;
  skippedUnregisteredCount: number;
  overview: StudentCohortOverview;
}> {
  const { schoolGate, event } = await getOwnedSchoolCareerFair(userId, eventId);
  if (!schoolGate.canManageEvents) {
    throw new CareerFairAppError(403, schoolGate.gateReason ?? "School verification required.");
  }

  if (
    event.event_status === "DRAFT" ||
    event.event_status === "COMPLETED" ||
    event.event_status === "CANCELLED"
  ) {
    throw new CareerFairAppError(
      400,
      event.event_status === "DRAFT"
        ? "Publish the career fair before dispatching student cohort invitations."
        : `Cannot invite cohorts to a ${event.event_status.toLowerCase()} career fair.`
    );
  }

  const [roster, rsvps] = await Promise.all([
    fetchSchoolStudentRosterForCohortsRepo(schoolGate.schoolId),
    fetchRsvpsForEventRepo(eventId),
  ]);

  const { eligibleRegistered, skippedUnregisteredCount } = filterEligibleCohortStudents(roster, {
    courseIds: input.course_ids !== undefined ? input.course_ids : event.target_course_ids,
    schoolYears: input.school_years !== undefined ? input.school_years : event.target_school_years,
    includeAlumni:
      input.include_alumni !== undefined ? input.include_alumni : event.include_alumni,
  });

  const existingStudentIds = new Set<number>();
  const existingUserIds = new Set<number>();
  for (const r of rsvps) {
    if (r.student_id) existingStudentIds.add(Number(r.student_id));
    if (r.user_id) existingUserIds.add(Number(r.user_id));
  }

  const toInvite = eligibleRegistered.filter(
    (st) =>
      !existingStudentIds.has(st.student_id) &&
      !existingUserIds.has(st.registered_user_id)
  );

  const nowPH = nowDbManila();
  if (toInvite.length > 0) {
    const payloads = toInvite.map((st) => {
      assertRsvpIdentityInvariant(st.student_id, st.registered_user_id);
      return {
        event_id: eventId,
        student_id: st.student_id,
        user_id: st.registered_user_id,
        rsvp_status: "INVITED",
        invited_at: nowPH,
        registered_at: null,
        first_checked_in_at: null,
        created_at: nowPH,
      };
    });

    await insertRsvpInvitesBatchRepo(payloads);

    const formattedStart = formatInterviewDateTime(event.starts_at, {
      timeZone: event.timezone,
      includeTimeZoneLabel: false,
    });
    await Promise.allSettled(
      toInvite.map((st) =>
        createFreelancerNotification({
          recipient_user_id: st.registered_user_id,
          event_type: "CAREER_FAIR_COHORT_INVITE",
          entity_type: "CAREER_FAIR_EVENT",
          entity_id: eventId,
          category: "INTERVIEWS",
          title: `Campus Career Fair Invitation: ${event.title}`,
          message: `${schoolGate.schoolName} invited you to attend "${event.title}" starting ${formattedStart}. Click to confirm your attendance.`,
          action_url: `/linkbridge/freelancer/career-fairs/${eventId}`,
          payload: { event_id: eventId, school_name: schoolGate.schoolName },
        })
      )
    );
  }

  const overview = await getEventStudentCohortOverview(userId, eventId, input);

  return {
    newlyInvitedCount: toInvite.length,
    skippedAlreadyInvitedCount: eligibleRegistered.length - toInvite.length,
    skippedUnregisteredCount,
    overview,
  };
}
