// src/modules/vos-admin/career-fairs/services/admin-career-fairs-booths.service.ts
import { randomBytes } from "node:crypto";
import { formatInterviewDateTime, nowDbManila } from "@/lib/datetime";
import { createEmployerNotification } from "@/lib/notifications/services/employer-notifications";
import { createAuditRecordRepo } from "@/modules/vos-admin/audit-trail/services/audit.repo";
import type {
  AdminCareerFairBoothItem,
  AdminCareerFairBoothStatus,
  AdminCareerFairEmployerInviteItem,
  AdminCareerFairEmployerInviteStatus,
  AdminCareerFairMeetingFormat,
  AdminCareerFairQueueMode,
  AdminVerifiedEmployerCandidate,
} from "../types/admin-career-fairs.types";
import type {
  AdminInviteEmployersInput,
  AdminReviewBoothInput,
} from "../types/admin-career-fairs.schema";
import {
  evaluateEmployerEligibilityGate,
  resolvePrimaryCompanyContactUserId,
  validateHostBoothTransition,
} from "./admin-career-fairs.helpers";
import {
  fetchActiveJobsSummaryByCompanyIdsRepo,
  fetchBoothByIdRepo,
  fetchBoothsForEventRepo,
  fetchCompaniesByIdsRepo,
  fetchCompanyUsersByCompanyIdsRepo,
  fetchEmployerInviteByIdRepo,
  fetchEmployerInvitesForEventRepo,
  fetchVerifiedActiveCompaniesRepo,
  insertEmployerInvitesRepo,
  updateBoothRepo,
  updateEmployerInviteRepo,
} from "./admin-career-fairs.repo";
import {
  AdminCareerFairAppError,
  getAdminCareerFairById,
} from "./admin-career-fairs.service";

export async function searchAdminEligibleEmployers(options: {
  eventId?: number;
  search?: string;
}): Promise<AdminVerifiedEmployerCandidate[]> {
  const companies = await fetchVerifiedActiveCompaniesRepo(options.search);
  if (companies.length === 0) return [];

  const companyIds = companies.map((c) => c.company_id);
  const [jobsSummaryMap, existingBooths, existingInvites] = await Promise.all([
    fetchActiveJobsSummaryByCompanyIdsRepo(companyIds),
    options.eventId ? fetchBoothsForEventRepo(options.eventId) : Promise.resolve([]),
    options.eventId ? fetchEmployerInvitesForEventRepo(options.eventId) : Promise.resolve([]),
  ]);

  const statusByCompany = new Map<number, AdminCareerFairBoothStatus>();
  for (const inv of existingInvites) {
    const cid = Number(inv.company_id);
    if (
      Number.isSafeInteger(cid) &&
      cid > 0 &&
      String(inv.invite_status ?? "").toUpperCase() === "PENDING"
    ) {
      statusByCompany.set(cid, "INVITED");
    }
  }
  for (const b of existingBooths) {
    const cid = Number(b.company_id);
    if (Number.isSafeInteger(cid) && cid > 0) {
      statusByCompany.set(
        cid,
        String(b.booth_status ?? "INVITED") as AdminCareerFairBoothStatus
      );
    }
  }

  const eligible: AdminVerifiedEmployerCandidate[] = [];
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
      is_active: comp.is_active,
      active_jobs_count: jobsSummary.count,
      sample_job_titles: jobsSummary.sampleTitles,
      existing_booth_status: statusByCompany.get(comp.company_id) ?? null,
    });
  }

  return eligible;
}

export async function listAdminEventBoothsAndInvites(eventId: number): Promise<{
  booths: AdminCareerFairBoothItem[];
  invites: AdminCareerFairEmployerInviteItem[];
}> {
  await getAdminCareerFairById(eventId);
  const [rawBooths, rawInvites] = await Promise.all([
    fetchBoothsForEventRepo(eventId),
    fetchEmployerInvitesForEventRepo(eventId),
  ]);

  const companyIds = Array.from(
    new Set(
      [...rawBooths, ...rawInvites]
        .map((r) => Number(r.company_id))
        .filter((cid) => Number.isSafeInteger(cid) && cid > 0)
    )
  );

  const [companiesMap, jobsSummaryMap] = await Promise.all([
    fetchCompaniesByIdsRepo(companyIds),
    fetchActiveJobsSummaryByCompanyIdsRepo(companyIds),
  ]);

  const booths: AdminCareerFairBoothItem[] = rawBooths.map((row) => {
    const cid = Number(row.company_id);
    const comp = companiesMap.get(cid);
    const jobs = jobsSummaryMap.get(cid);
    return {
      booth_id: Number(row.booth_id),
      event_id: Number(row.event_id),
      company_id: cid,
      booth_title: String(row.booth_title || comp?.company_name || `Company #${cid}`),
      booth_description: typeof row.booth_description === "string" ? row.booth_description : null,
      queue_mode: (row.queue_mode as AdminCareerFairQueueMode) || "TIME_SLOTTED",
      meeting_format: (row.meeting_format as AdminCareerFairMeetingFormat) || "ONLINE",
      external_meeting_url:
        typeof row.external_meeting_url === "string" ? row.external_meeting_url : null,
      onsite_booth_location:
        typeof row.onsite_booth_location === "string" ? row.onsite_booth_location : null,
      booth_status: (row.booth_status as AdminCareerFairBoothStatus) || "INVITED",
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

  const invites: AdminCareerFairEmployerInviteItem[] = rawInvites.map((row) => {
    const cid = Number(row.company_id);
    const comp = companiesMap.get(cid);
    const jobs = jobsSummaryMap.get(cid);
    return {
      invite_id: Number(row.invite_id),
      event_id: Number(row.event_id),
      company_id: cid,
      invite_token: String(row.invite_token ?? ""),
      invitation_note: typeof row.invitation_note === "string" ? row.invitation_note : null,
      meeting_format: (row.meeting_format as AdminCareerFairMeetingFormat) || "ONLINE",
      queue_mode: (row.queue_mode as AdminCareerFairQueueMode) || "TIME_SLOTTED",
      invite_status: (row.invite_status as AdminCareerFairEmployerInviteStatus) || "PENDING",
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

  return { booths, invites };
}

export async function inviteEmployersToAdminPlatformEvent(
  adminId: number,
  eventId: number,
  input: AdminInviteEmployersInput
): Promise<{
  invitedCount: number;
  invites: AdminCareerFairEmployerInviteItem[];
  booths: AdminCareerFairBoothItem[];
}> {
  const event = await getAdminCareerFairById(eventId);
  if (event.host_type !== "PLATFORM") {
    throw new AdminCareerFairAppError(
      403,
      "Only platform-hosted fairs accept invitations directly from LinkBridge Admin."
    );
  }
  if (event.event_status === "COMPLETED" || event.event_status === "CANCELLED") {
    throw new AdminCareerFairAppError(
      400,
      `Cannot invite employers to a ${event.event_status.toLowerCase()} event.`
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

  const existingBoothSet = new Set(existingBooths.map((b) => Number(b.company_id)));
  const existingInviteByCompany = new Map<number, Record<string, unknown>>();
  for (const inv of existingInvites) {
    existingInviteByCompany.set(Number(inv.company_id), inv);
  }

  for (const cid of input.company_ids) {
    if (existingBoothSet.has(cid)) {
      const compName = companiesMap.get(cid)?.company_name ?? `Company #${cid}`;
      throw new AdminCareerFairAppError(409, `${compName} already has a confirmed booth.`);
    }
    const prev = existingInviteByCompany.get(cid);
    if (prev && String(prev.invite_status ?? "").toUpperCase() === "PENDING") {
      const compName = companiesMap.get(cid)?.company_name ?? `Company #${cid}`;
      throw new AdminCareerFairAppError(409, `${compName} already has a pending invitation.`);
    }
    const comp = companiesMap.get(cid);
    if (!comp) throw new AdminCareerFairAppError(404, `Company #${cid} not found.`);

    const gate = evaluateEmployerEligibilityGate({
      verification_status: comp.verification_status,
      is_active: comp.is_active,
      active_jobs_count: jobsSummaryMap.get(cid)?.count ?? 0,
    });
    if (!gate.eligible) {
      throw new AdminCareerFairAppError(400, `${comp.company_name}: ${gate.reason}`);
    }
  }

  const nowPH = nowDbManila();
  const note = input.invitation_note?.trim() || null;
  const toInsert: Array<Record<string, unknown>> = [];
  const tokenByCompany = new Map<number, string>();

  for (const cid of input.company_ids) {
    const token = randomBytes(24).toString("hex");
    tokenByCompany.set(cid, token);
    const prev = existingInviteByCompany.get(cid);

    if (prev) {
      await updateEmployerInviteRepo(Number(prev.invite_id), {
        invite_token: token,
        invitation_note: note,
        meeting_format: input.meeting_format,
        queue_mode: input.queue_mode,
        invite_status: "PENDING",
        invited_by_user_id: adminId,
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
        invited_by_user_id: adminId,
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
      const token = tokenByCompany.get(cid);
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
        title: `Platform Career Fair Invite: ${event.title}`,
        message: `LinkBridge invited ${comp?.company_name ?? "your company"} to host a booth on ${formattedStart}. Click to confirm or decline.`,
        action_url: `/linkbridge/client/career-fairs/invites/${token}`,
        payload: { event_id: eventId, invite_token: token },
      });
    })
  );

  await createAuditRecordRepo({
    event_type: "ADMIN_CAREER_FAIR_EMPLOYERS_INVITED",
    event_category: "ADMIN",
    action: "CREATE",
    status: "SUCCESS",
    actor_type: "ADMIN",
    actor_user_id: adminId,
    resource_type: "CAREER_FAIR_INVITE",
    resource_id: String(eventId),
    resource_name: event.title,
    organization_type: "PLATFORM",
    new_values: { invited_company_ids: input.company_ids },
  });

  const lists = await listAdminEventBoothsAndInvites(eventId);
  return { invitedCount: input.company_ids.length, ...lists };
}

export async function revokeAdminEmployerInvite(
  adminId: number,
  eventId: number,
  inviteId: number
): Promise<AdminCareerFairEmployerInviteItem[]> {
  const event = await getAdminCareerFairById(eventId);
  if (event.host_type !== "PLATFORM") {
    throw new AdminCareerFairAppError(403, "Cannot revoke invites on school-hosted fairs.");
  }
  const invite = await fetchEmployerInviteByIdRepo(inviteId);
  if (!invite || Number(invite.event_id) !== eventId) {
    throw new AdminCareerFairAppError(404, "Employer invitation not found.");
  }
  if (String(invite.invite_status ?? "").toUpperCase() !== "PENDING") {
    throw new AdminCareerFairAppError(400, "Only pending invitations can be revoked.");
  }

  await updateEmployerInviteRepo(inviteId, {
    invite_status: "REVOKED",
    updated_at: nowDbManila(),
  });

  await createAuditRecordRepo({
    event_type: "ADMIN_CAREER_FAIR_INVITE_REVOKED",
    event_category: "ADMIN",
    action: "STATUS_CHANGE",
    status: "SUCCESS",
    actor_type: "ADMIN",
    actor_user_id: adminId,
    resource_type: "CAREER_FAIR_INVITE",
    resource_id: String(inviteId),
    resource_name: event.title,
    organization_type: "PLATFORM",
  });

  const { invites } = await listAdminEventBoothsAndInvites(eventId);
  return invites;
}

export async function reviewAdminEventBooth(
  adminId: number,
  eventId: number,
  boothId: number,
  input: AdminReviewBoothInput
): Promise<AdminCareerFairBoothItem[]> {
  const event = await getAdminCareerFairById(eventId);
  if (event.event_status === "COMPLETED" || event.event_status === "CANCELLED") {
    throw new AdminCareerFairAppError(
      400,
      `Cannot modify booths on a ${event.event_status.toLowerCase()} career fair.`
    );
  }
  if (event.host_type === "SCHOOL" && input.action !== "withdraw") {
    throw new AdminCareerFairAppError(
      403,
      "For school-hosted fairs, administrators may only withdraw non-compliant booths."
    );
  }

  const booth = await fetchBoothByIdRepo(boothId);
  if (!booth || Number(booth.event_id) !== eventId) {
    throw new AdminCareerFairAppError(404, "Booth record not found.");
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
    const { booths } = await listAdminEventBoothsAndInvites(eventId);
    return booths;
  }

  const targetStatus = input.action === "approve" ? "APPROVED" : "WITHDRAWN";
  const approvedOrActive = event.turnout.approvedBooths + event.turnout.activeBooths;
  const check = validateHostBoothTransition(
    String(booth.booth_status ?? "INVITED") as AdminCareerFairBoothStatus,
    targetStatus,
    { approvedOrActiveCount: approvedOrActive, maxBooths: event.max_booths }
  );
  if (!check.ok) throw new AdminCareerFairAppError(check.status, check.error);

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
      throw new AdminCareerFairAppError(
        400,
        `Cannot approve ${comp?.company_name ?? "company"}: ${gate.reason}`
      );
    }
  }

  await updateBoothRepo(boothId, {
    booth_status: targetStatus,
    updated_at: nowPH,
    ...(targetStatus === "APPROVED"
      ? {
          approved_by_user_id: adminId,
          ...(input.onsite_booth_location !== undefined
            ? { onsite_booth_location: input.onsite_booth_location?.trim() || null }
            : {}),
        }
      : { withdrawal_reason: input.withdrawal_reason?.trim() || null }),
    ...(input.review_remarks !== undefined
      ? { review_remarks: input.review_remarks?.trim() || null }
      : {}),
  });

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
          ? `Your booth for "${event.title}" has been approved.`
          : `Your booth for "${event.title}" was withdrawn by platform administration.${
              input.withdrawal_reason ? ` Reason: ${input.withdrawal_reason.trim()}` : ""
            }`,
      action_url: "/linkbridge/client/dashboard",
      payload: { event_id: eventId, booth_id: boothId, status: targetStatus },
    }).catch(() => null);
  }

  await createAuditRecordRepo({
    event_type:
      event.host_type === "SCHOOL" && targetStatus === "WITHDRAWN"
        ? "ADMIN_COMPLIANCE_BOOTH_WITHDRAWN"
        : `ADMIN_CAREER_FAIR_BOOTH_${targetStatus}`,
    event_category: "ADMIN",
    action: event.host_type === "SCHOOL" ? "OVERRIDE" : "STATUS_CHANGE",
    status: "SUCCESS",
    actor_type: "ADMIN",
    actor_user_id: adminId,
    resource_type: "CAREER_FAIR_BOOTH",
    resource_id: String(boothId),
    resource_name: comp?.company_name ?? `Company #${companyId}`,
    organization_type: event.host_type === "SCHOOL" ? "SCHOOL" : "PLATFORM",
    organization_id: event.host_school_id,
    reason: input.withdrawal_reason?.trim() || null,
  });

  const { booths } = await listAdminEventBoothsAndInvites(eventId);
  return booths;
}
