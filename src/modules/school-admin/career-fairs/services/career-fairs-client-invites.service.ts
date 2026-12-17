// src/modules/school-admin/career-fairs/services/career-fairs-client-invites.service.ts
import { nowDbManila } from "@/lib/datetime";
import { createFreelancerNotification } from "@/lib/notifications/services/freelancer-notifications";
import { fetchSchoolByIdRepo } from "@/modules/school-admin/services/school-admin.repo";
import type {
  CareerFairEmployerInviteItem,
  CareerFairEmployerInviteStatus,
  CareerFairMeetingFormat,
  CareerFairQueueMode,
  ClientEmployerInviteView,
} from "../types/career-fairs.types";
import type { RespondEmployerInviteInput } from "../types/career-fairs.schema";
import {
  evaluateEmployerEligibilityGate,
  normalizeCareerFairEventRecord,
} from "./career-fairs.helpers";
import {
  fetchBoothsForEventRepo,
  fetchCareerFairEventByIdRepo,
  fetchEmployerInviteByTokenRepo,
  insertBoothInvitesRepo,
  updateEmployerInviteRepo,
} from "./career-fairs.repo";
import {
  fetchActiveJobsSummaryByCompanyIdsRepo,
  fetchCompaniesByIdsRepo,
} from "./career-fairs-employers.repo";
import { CareerFairAppError } from "./career-fairs.service";

function mapClientInviteItem(
  row: Record<string, unknown>,
  company: {
    company_name?: string;
    company_logo?: string | null;
    company_city?: string | null;
    company_province?: string | null;
  } | undefined,
  activeJobsCount: number
): CareerFairEmployerInviteItem {
  const cid = Number(row.company_id);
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
    company_name: company?.company_name ?? `Company #${cid}`,
    company_logo: company?.company_logo ?? null,
    company_city: company?.company_city ?? null,
    company_province: company?.company_province ?? null,
    active_jobs_count: activeJobsCount,
  };
}

/**
 * Loads an employer invitation by its cryptographic token for the authenticated client's company.
 */
export async function getEmployerInviteByTokenForClient(
  token: string,
  companyId: number
): Promise<ClientEmployerInviteView> {
  const rawInvite = await fetchEmployerInviteByTokenRepo(token);
  if (!rawInvite) {
    throw new CareerFairAppError(404, "Career fair invitation link was not found.");
  }

  const inviteCompanyId = Number(rawInvite.company_id);
  if (inviteCompanyId !== companyId) {
    throw new CareerFairAppError(
      403,
      "Forbidden: this invitation belongs to a different employer company."
    );
  }

  const eventId = Number(rawInvite.event_id);
  const rawEvent = await fetchCareerFairEventByIdRepo(eventId);
  if (!rawEvent) {
    throw new CareerFairAppError(404, "Career fair event not found.");
  }

  const event = normalizeCareerFairEventRecord(rawEvent);
  const [companiesMap, jobsSummaryMap, school] = await Promise.all([
    fetchCompaniesByIdsRepo([companyId]),
    fetchActiveJobsSummaryByCompanyIdsRepo([companyId]),
    event.host_school_id ? fetchSchoolByIdRepo(event.host_school_id) : Promise.resolve(null),
  ]);

  const invite = mapClientInviteItem(
    rawInvite,
    companiesMap.get(companyId),
    jobsSummaryMap.get(companyId)?.count ?? 0
  );

  return {
    invite,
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
      max_booths: event.max_booths,
    },
    school: school
      ? {
          school_id: Number(school.school_id),
          school_name: school.school_name,
          city_municipality: school.city_municipality ?? null,
          province: school.province ?? null,
        }
      : null,
  };
}

/**
 * Processes an employer's explicit confirmation (`accept`) or `decline` on a booth invitation.
 * A `vs_career_fair_booth` record is ONLY created when the employer clicks Confirm (`accept`).
 */
export async function respondToEmployerInvite(
  token: string,
  userId: number,
  companyId: number,
  input: RespondEmployerInviteInput
): Promise<ClientEmployerInviteView> {
  const view = await getEmployerInviteByTokenForClient(token, companyId);
  const { invite, event } = view;

  if (invite.invite_status !== "PENDING") {
    throw new CareerFairAppError(
      409,
      `This invitation has already been ${invite.invite_status.toLowerCase()}.`
    );
  }

  if (event.event_status === "COMPLETED" || event.event_status === "CANCELLED") {
    throw new CareerFairAppError(
      400,
      `Cannot respond to an invitation for a ${event.event_status.toLowerCase()} career fair.`
    );
  }

  const nowPH = nowDbManila();

  if (input.action === "decline") {
    await updateEmployerInviteRepo(invite.invite_id, {
      invite_status: "DECLINED",
      decline_reason: input.decline_reason?.trim() || null,
      responded_by_user_id: userId,
      responded_at: nowPH,
      updated_at: nowPH,
    });
    return getEmployerInviteByTokenForClient(token, companyId);
  }

  // action === "accept" -> enforce Employer Gate + max_booths + create confirmed booth
  const [companiesMap, jobsSummaryMap, existingBooths] = await Promise.all([
    fetchCompaniesByIdsRepo([companyId]),
    fetchActiveJobsSummaryByCompanyIdsRepo([companyId]),
    fetchBoothsForEventRepo(event.event_id),
  ]);

  const comp = companiesMap.get(companyId);
  if (!comp) {
    throw new CareerFairAppError(404, "Employer company record not found.");
  }

  const gate = evaluateEmployerEligibilityGate({
    verification_status: comp.verification_status,
    is_active: comp.is_active,
    active_jobs_count: jobsSummaryMap.get(companyId)?.count ?? 0,
  });
  if (!gate.eligible) {
    throw new CareerFairAppError(400, gate.reason ?? "Company is not eligible to host a booth.");
  }

  const alreadyHasBooth = existingBooths.find((b) => Number(b.company_id) === companyId);
  if (alreadyHasBooth) {
    throw new CareerFairAppError(409, "Your company already has a booth for this event.");
  }

  const approvedOrActiveCount = existingBooths.filter((b) => {
    const st = String(b.booth_status ?? "").toUpperCase();
    return st === "APPROVED" || st === "ACTIVE";
  }).length;

  if (
    typeof event.max_booths === "number" &&
    event.max_booths > 0 &&
    approvedOrActiveCount >= event.max_booths
  ) {
    throw new CareerFairAppError(
      409,
      `Booth capacity (${event.max_booths}) for this event has already been reached.`
    );
  }

  const chosenFormat = input.meeting_format ?? invite.meeting_format;
  const chosenQueueMode = input.queue_mode ?? invite.queue_mode;
  const chosenMeetingUrl =
    chosenFormat === "ONLINE" ? input.external_meeting_url?.trim() || null : null;

  const inserted = await insertBoothInvitesRepo([
    {
      event_id: event.event_id,
      company_id: companyId,
      booth_title: comp.company_name,
      booth_description: null,
      queue_mode: chosenQueueMode,
      meeting_format: chosenFormat,
      external_meeting_url: chosenMeetingUrl,
      onsite_booth_location: null,
      booth_status: "APPROVED",
      invitation_note: invite.invitation_note,
      review_remarks: "Confirmed by employer via invitation link.",
      withdrawal_reason: null,
      invited_by_user_id: invite.invited_by_user_id,
      approved_by_user_id: invite.invited_by_user_id,
      responded_at: nowPH,
      created_at: nowPH,
      updated_at: nowPH,
    },
  ]);

  const createdBoothId = Number(inserted[0]?.booth_id);
  await updateEmployerInviteRepo(invite.invite_id, {
    invite_status: "ACCEPTED",
    booth_id: Number.isSafeInteger(createdBoothId) && createdBoothId > 0 ? createdBoothId : null,
    responded_by_user_id: userId,
    responded_at: nowPH,
    updated_at: nowPH,
  });

  // Notify inviting school admin if available
  if (invite.invited_by_user_id) {
    await createFreelancerNotification({
      recipient_user_id: invite.invited_by_user_id,
      event_type: "CAREER_FAIR_BOOTH_CONFIRMED",
      entity_type: "CAREER_FAIR_EVENT",
      entity_id: event.event_id,
      category: "INTERVIEWS",
      title: `Booth Confirmed: ${comp.company_name}`,
      message: `${comp.company_name} accepted your invitation and confirmed their booth for "${event.title}".`,
      action_url: "/linkbridge/school-admin/career-fairs",
      payload: { event_id: event.event_id, booth_id: createdBoothId, company_id: companyId },
    }).catch(() => null);
  }

  return getEmployerInviteByTokenForClient(token, companyId);
}
