import type { AuthenticatedSession } from "@/lib/authenticated-session";
import { createNotification } from "@/lib/notifications";
import { createEmployerNotification } from "@/lib/notifications/services/employer-notifications";
import { directusItems, directusRequest } from "@/lib/server/directus";
import { badRequest, forbidden, HttpError, toId } from "@/lib/server/route";
import { getPHTimeString } from "@/lib/utils";
import { LOGIN_ELIGIBLE_ACCOUNT_STATUSES } from "@/lib/status-validator";
import { changeUserStatus } from "../../account-status-management/services/account-status.service";
import { createAuditRecordStrictRepo } from "../../audit-trail/services/audit.repo";
import type { ContentReportDetail, ContentReportItem, MessageReportItem, ReviewReportItem, ReportUser } from "../types/reports.types";
import { patchContentReportRepo } from "./content-reports.repo";
import { patchMessageReportRepo, softDeleteMessagesRepo, verifyMessageTargets } from "./message-reports.repo";
import {
  formatReportReference,
  reportRefPrefixForContent,
  validateContentReportPatch,
} from "./report-catalog";
import { moderateCompanyReviewRepo, patchReviewReportRepo } from "./review-reports.repo";
import { validateMessageReportPatch, validateReviewReportPatch } from "./reports.helpers";
import { fetchUsers, type ReportUpdate } from "./reports.repo";

type Item = MessageReportItem | ReviewReportItem;

function actor(session: AuthenticatedSession): ReportUser {
  const user_id = toId(session.userId);
  if (!user_id) throw forbidden("A valid administrator ID is required.");
  return {
    user_id, user_email: session.user.user_email || String(session.payload.user_email || ""),
    user_fname: session.user.user_fname || "", user_lname: session.user.user_lname || "",
    status: session.user.status || "",
  };
}

async function resolveUserPortal(userId: number): Promise<{ isClient: boolean; portal: "client" | "school-admin" | "freelancer" }> {
  try {
    const [row] = await directusItems<{ role_id: number }>("vs_user", {
      query: new URLSearchParams({
        filter: JSON.stringify({ user_id: { _eq: userId } }),
        fields: "role_id",
        limit: "1",
      }).toString(),
    });
    const roleId = Number(row?.role_id);
    if (roleId === 2) return { isClient: true, portal: "client" };
    if (roleId === 4) return { isClient: false, portal: "school-admin" };
  } catch {
    // Fallback to freelancer portal when role lookup is unavailable
  }
  return { isClient: false, portal: "freelancer" };
}

function portalDashboardUrl(portal: "client" | "school-admin" | "freelancer"): string {
  return portal === "school-admin" ? "/linkbridge/school-admin" : `/linkbridge/${portal}/dashboard`;
}

async function notify(
  warnings: string[],
  params: Parameters<typeof createNotification>[0] & {
    resolveActionUrl?: (portal: "client" | "school-admin" | "freelancer") => string;
  },
  warning: string,
) {
  const { isClient, portal } = await resolveUserPortal(params.recipient_user_id);
  const { resolveActionUrl, ...rest } = params;
  const payload = {
    ...rest,
    action_url: rest.action_url || (resolveActionUrl ? resolveActionUrl(portal) : portalDashboardUrl(portal)),
  };
  const sent = await (isClient ? createEmployerNotification(payload) : createNotification(payload)).catch(() => false);
  if (!sent) warnings.push(warning);
}

async function audit(item: Item, update: ReportUpdate, warnings: string[], failed: boolean, targets?: number[]) {
  const isMessage = "message_id" in item;
  try {
    await createAuditRecordStrictRepo({
      event_type: isMessage ? "MESSAGE_REPORT_UPDATED" : "COMPANY_REVIEW_REPORT_UPDATED",
      event_category: isMessage ? "MESSAGE" : "COMPANY",
      action: "STATUS_CHANGE", status: failed ? "FAILED" : "SUCCESS",
      actor_type: "ADMIN", actor_user_id: update.reviewed_by_user_id,
      resource_type: isMessage ? "MESSAGE_REPORT" : "COMPANY_REVIEW_REPORT",
      resource_id: String(item.report_id), reason: update.resolution_reason,
      old_values: { status: item.status, resolution_action: item.resolution_action, reviewed_by_user_id: item.reviewed_by_user_id },
      new_values: {
        status: update.status, review_decision: update.review_decision ?? null,
        resolution_action: update.resolution_action, reason_code: item.reason_code,
        has_admin_response: Boolean(update.admin_response),
        ...(isMessage ? { reported_user_id: item.reported_user_id, conversation_id: item.conversation_id,
          target_message_ids: targets } : { review_id: item.review_id }),
        warnings: [...warnings],
      },
    }, { requireWrite: true });
  } catch {
    warnings.push("The report changed, but the audit record could not be saved.");
  }
}

export async function openReport<T extends Item>(item: T, session: AuthenticatedSession) {
  const warnings: string[] = [];
  if (item.status !== "PENDING") return { item, warnings };
  const moderator = actor(session);
  const now = getPHTimeString();
  const update: ReportUpdate = {
    status: "UNDER_REVIEW", reviewed_by_user_id: moderator.user_id, reviewed_at: now,
    updated_at: now, resolution_action: null, resolution_reason: null,
  };
  if ("message_id" in item) await patchMessageReportRepo(item, update);
  else await patchReviewReportRepo(item, update);
  await audit(item, update, warnings, false);
  return { item: { ...item, ...update, moderator }, warnings };
}

export async function decideReport(item: Item, input: unknown, session: AuthenticatedSession) {
  if (item.status === "ACTIONED" || item.status === "DISMISSED") {
    throw new HttpError(409, "This report has already been resolved.");
  }
  const parsed = "message_id" in item ? validateMessageReportPatch(input) : validateReviewReportPatch(input);
  if (!parsed.success) throw badRequest(parsed.error.issues[0].message);
  const decision = parsed.data;
  const moderator = actor(session);
  const adminId = moderator.user_id;
  const warnings: string[] = [];
  const now = getPHTimeString();
  const update: ReportUpdate = {
    status: decision.status,
    review_decision: decision.review_decision ?? null,
    admin_response: decision.admin_response ?? null,
    resolution_action: decision.resolution_action,
    resolution_reason: decision.resolution_reason,
    reviewed_by_user_id: adminId,
    reviewed_at: now,
    updated_at: now,
  };
  let targets: number[] | undefined;
  let failed = false;
  if ("message_id" in item && !("reviewStatus" in decision)) {
    const userId = item.reported_user_id;
    const parties = [item.conversation?.client_id, item.conversation?.freelancer_id];
    if (decision.resolution_action !== "NO_ACTION" && (!parties.includes(userId) ||
        !parties.includes(item.reporter_user_id) || userId === item.reporter_user_id || userId === adminId)) {
      throw badRequest("The reported participant could not be verified.");
    }
    if (decision.resolution_action === "REMOVE_MESSAGE") {
      targets = decision.target_message_ids ?? [item.message_id];
      await verifyMessageTargets(targets, item);
    }
    if (decision.resolution_action === "SUSPEND_USER") {
      if (!item.reported_user || !LOGIN_ELIGIBLE_ACCOUNT_STATUSES.includes(item.reported_user.status)) {
        throw badRequest("Check the current account status before suspending this user.");
      }
      if (!moderator.user_email) {
        moderator.user_email = (await fetchUsers([adminId])).get(adminId)?.user_email || "";
        if (!moderator.user_email) throw forbidden("Could not identify the administrator email.");
      }
    }
    await patchMessageReportRepo(item, update);
    try {
      if (targets) {
        await softDeleteMessagesRepo(targets, item, adminId, now);
      } else if (decision.resolution_action === "WARN_USER") {
        await notify(warnings, {
          event_type: "community_guidelines_warning", recipient_user_id: userId,
          category: "System Activity", title: "Community guidelines warning",
          message: "Your messaging activity violated LinkBridge community guidelines. Keep conversations respectful and safe. Further violations may result in suspension.",
          resolveActionUrl: (portal) =>
            portal === "school-admin" ? "/linkbridge/school-admin" : `/linkbridge/${portal}/messaging`,
        }, "The user warning could not be sent.");
        failed = warnings.length > 0;
      } else if (decision.resolution_action === "SUSPEND_USER") {
        const reason = decision.resolution_reason!;
        warnings.push(...await changeUserStatus(userId, "SUSPENDED", moderator.user_email, item.reason_code, reason, reason));
        item.reported_user = { ...item.reported_user!, status: "SUSPENDED" };
        await notify(warnings, {
          event_type: "account_status_change", recipient_user_id: userId, category: "System Activity",
          title: "Your account has been suspended", message: reason, action_url: "/linkbridge/suspended",
        }, "The suspension notification could not be sent.");
      }
    } catch {
      failed = true;
      warnings.push(targets ? "The report was saved. Verify message removal in the conversation." :
        "The report was saved. Verify the suspension and notification in Account Status.");
    }
  } else if ("review_id" in item && "reviewStatus" in decision) {
    if (decision.reviewStatus && !item.review) throw badRequest("This review is unavailable.");
    await patchReviewReportRepo(item, update);
    if (decision.reviewStatus) {
      try {
        item.review = await moderateCompanyReviewRepo(item.review_id, decision.reviewStatus, adminId, decision.resolution_reason!, now);
      } catch {
        failed = true;
        warnings.push("The report was saved, but the review status change could not be confirmed.");
      }
    }
  } else {
    throw badRequest("Invalid report action.");
  }

  if (decision.status !== "UNDER_REVIEW") {
    let summary = `Your report (Report #${item.report_id}) has been reviewed.`;
    if ("message_id" in item) {
      const scopeLabel = item.report_scope === "CONVERSATION" ? "conversation report" : "message report";
      const targetName = [item.reported_user?.user_fname, item.reported_user?.user_lname]
        .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
        .map((part) => part.trim())
        .join(" ");
      summary = targetName
        ? `Your ${scopeLabel} regarding ${targetName} has been reviewed.`
        : `Your ${scopeLabel} has been reviewed.`;
    } else if ("review_id" in item) {
      const companyName = item.company?.company_name?.trim() || "";
      summary = companyName
        ? `Your company review report on ${companyName} has been reviewed.`
        : `Your company review report has been reviewed.`;
    }

    const reportRef = "message_id" in item
      ? formatReportReference(
          item.reference_no,
          item.report_scope === "CONVERSATION" ? "CNV" : "MSG",
          item.report_id,
        )
      : formatReportReference(item.reference_no, "REV", item.report_id);
    await notify(warnings, {
      event_type: "report_reviewed", recipient_user_id: item.reporter_user_id, category: "System Activity",
      title: "Report reviewed",
      message: `${summary} Thank you for helping keep LinkBridge safe.`,
      resolveActionUrl: (portal) => `/linkbridge/${portal}/reports?report=${encodeURIComponent(reportRef)}`,
    }, "The reporter notification could not be sent.");
  }
  await audit(item, update, warnings, failed, targets);
  return { item: { ...item, ...update, moderator }, warnings };
}

async function auditContent(
  item: ContentReportItem,
  update: ReportUpdate,
  warnings: string[],
  failed: boolean,
) {
  try {
    await createAuditRecordStrictRepo(
      {
        event_type: "CONTENT_REPORT_UPDATED",
        event_category: "TRUST_SAFETY",
        action: "STATUS_CHANGE",
        status: failed ? "FAILED" : "SUCCESS",
        actor_type: "ADMIN",
        actor_user_id: update.reviewed_by_user_id,
        resource_type: `${item.target_type}_REPORT`,
        resource_id: String(item.report_id),
        reason: update.resolution_reason,
        old_values: {
          status: item.status,
          resolution_action: item.resolution_action,
          reviewed_by_user_id: item.reviewed_by_user_id,
        },
        new_values: {
          status: update.status,
          review_decision: update.review_decision ?? null,
          resolution_action: update.resolution_action,
          has_admin_response: Boolean(update.admin_response),
          reason_code: item.reason_code,
          target_type: item.target_type,
          target_id: item.target_id,
          reported_user_id: item.reported_user_id,
          company_id: item.company_id,
          warnings: [...warnings],
        },
      },
      { requireWrite: true },
    );
  } catch {
    warnings.push("The report changed, but the audit record could not be saved.");
  }
}

export async function openContentReport(item: ContentReportDetail, session: AuthenticatedSession) {
  const warnings: string[] = [];
  if (item.status !== "PENDING") return { item, warnings };
  const moderator = actor(session);
  const now = getPHTimeString();
  const update: ReportUpdate = {
    status: "UNDER_REVIEW",
    reviewed_by_user_id: moderator.user_id,
    reviewed_at: now,
    updated_at: now,
    resolution_action: null,
    resolution_reason: null,
  };
  await patchContentReportRepo(item, update);
  await auditContent(item, update, warnings, false);
  return { item: { ...item, ...update, moderator }, warnings };
}

export async function decideContentReport(
  item: ContentReportDetail,
  input: unknown,
  session: AuthenticatedSession,
) {
  if (item.status === "ACTIONED" || item.status === "DISMISSED") {
    throw new HttpError(409, "This report has already been resolved.");
  }
  const parsed = validateContentReportPatch(item.target_type, input);
  if (!parsed.success) throw badRequest(parsed.error.issues[0].message);
  const decision = parsed.data;
  const moderator = actor(session);
  const adminId = moderator.user_id;
  const warnings: string[] = [];
  const now = getPHTimeString();
  const update: ReportUpdate = {
    status: decision.status,
    review_decision: decision.review_decision ?? null,
    admin_response: decision.admin_response ?? null,
    resolution_action: decision.resolution_action,
    resolution_reason: decision.resolution_reason,
    reviewed_by_user_id: adminId,
    reviewed_at: now,
    updated_at: now,
  };

  const targetUserId = item.reported_user_id;
  const accountAction = ["WARN_USER", "RESTRICT_USER", "SUSPEND_USER", "BAN_USER"].includes(
    decision.resolution_action,
  );
  if (accountAction && (!targetUserId || targetUserId === adminId)) {
    throw badRequest("No eligible account is associated with this report.");
  }
  if (["RESTRICT_USER", "SUSPEND_USER", "BAN_USER"].includes(decision.resolution_action)) {
    if (!item.reported_user || !LOGIN_ELIGIBLE_ACCOUNT_STATUSES.includes(item.reported_user.status)) {
      throw badRequest("Check the current account status before restricting or suspending this user.");
    }
    if (!moderator.user_email) {
      moderator.user_email = (await fetchUsers([adminId])).get(adminId)?.user_email || "";
      if (!moderator.user_email) throw forbidden("Could not identify the administrator email.");
    }
  }

  await patchContentReportRepo(item, update);

  let failed = false;
  try {
    if (decision.resolution_action === "CLOSE_JOB") {
      await directusRequest(`/items/vs_job_posting/${item.target_id}`, {
        method: "PATCH",
        body: { status: "CLOSED", updated_at: now },
      });
      if (targetUserId) {
        await notify(
          warnings,
          {
            event_type: "trust_safety_job_closed",
            recipient_user_id: targetUserId,
            category: "System Activity",
            title: "Job posting closed by Trust & Safety",
            message: `Your job posting "${item.target_title}" was closed following a Trust & Safety review. Reason: ${decision.resolution_reason}`,
            action_url: "/linkbridge/client/jobs",
          },
          "The employer job-closure notification could not be sent.",
        );
      }
    } else if (decision.resolution_action === "HIDE_COMPANY") {
      await directusRequest(`/items/vs_company/${item.target_id}`, {
        method: "PATCH",
        body: { is_public: 0, updated_at: now },
      });
      if (targetUserId) {
        await notify(
          warnings,
          {
            event_type: "trust_safety_company_hidden",
            recipient_user_id: targetUserId,
            category: "System Activity",
            title: "Company profile hidden by Trust & Safety",
            message: `Your company profile "${item.target_title}" has been hidden from public listings following a Trust & Safety review. Reason: ${decision.resolution_reason}`,
            action_url: "/linkbridge/client/company-profile",
          },
          "The company owner notification could not be sent.",
        );
      }
    } else if (decision.resolution_action === "SUSPEND_COMPANY") {
      await directusRequest(`/items/vs_company/${item.target_id}`, {
        method: "PATCH",
        body: {
          verification_status: "SUSPENDED",
          is_public: 0,
          is_active: 0,
          rejection_reason: decision.resolution_reason,
          updated_at: now,
        },
      });
      const activeJobs = await directusItems<{ job_id: number }>("vs_job_posting", {
        query: new URLSearchParams({
          filter: JSON.stringify({ company_id: { _eq: item.target_id }, status: { _eq: "ACTIVE" } }),
          fields: "job_id",
          limit: "200",
        }).toString(),
      });
      if (activeJobs.length) {
        await directusRequest("/items/vs_job_posting", {
          method: "PATCH",
          body: {
            keys: activeJobs.map((j) => j.job_id),
            data: { status: "CLOSED", updated_at: now },
          },
        });
      }
      if (targetUserId) {
        await notify(
          warnings,
          {
            event_type: "trust_safety_company_suspended",
            recipient_user_id: targetUserId,
            category: "System Activity",
            title: "Company suspended by Trust & Safety",
            message: `Your company "${item.target_title}" has been suspended and active job postings were closed. Reason: ${decision.resolution_reason}`,
            action_url: "/linkbridge/client/company-profile",
          },
          "The company suspension notification could not be sent.",
        );
      }
    } else if (decision.resolution_action === "WARN_USER" && targetUserId) {
      await notify(
        warnings,
        {
          event_type: "community_guidelines_warning",
          recipient_user_id: targetUserId,
          category: "System Activity",
          title: "Trust & Safety policy warning",
          message: `Following a Trust & Safety review of "${item.target_title}", a formal warning has been issued for conduct inconsistent with LinkBridge guidelines. Further violations may result in additional administrative action.`,
          resolveActionUrl: (portal) => portalDashboardUrl(portal),
        },
        "The policy warning notification could not be sent.",
      );
      failed = warnings.length > 0;
    } else if (decision.resolution_action === "RESTRICT_USER" && targetUserId) {
      const publicNotice =
        "Account restrictions have been applied following a LinkBridge Trust & Safety review.";
      warnings.push(
        ...(await changeUserStatus(
          targetUserId,
          "LIMITED",
          moderator.user_email,
          item.reason_code,
          publicNotice,
          decision.resolution_reason ?? undefined,
          null,
          ["PUBLISH_JOBS", "SEND_MESSAGES"],
        )),
      );
      item.reported_user = { ...item.reported_user!, status: "LIMITED" };
      await notify(
        warnings,
        {
          event_type: "account_status_change",
          recipient_user_id: targetUserId,
          category: "System Activity",
          title: "Account restrictions applied",
          message: publicNotice,
          resolveActionUrl: (portal) => portalDashboardUrl(portal),
        },
        "The account restriction notification could not be sent.",
      );
    } else if (decision.resolution_action === "SUSPEND_USER" && targetUserId) {
      const publicReason =
        "Your account has been suspended following a LinkBridge Trust & Safety policy review.";
      warnings.push(
        ...(await changeUserStatus(
          targetUserId,
          "SUSPENDED",
          moderator.user_email,
          item.reason_code,
          publicReason,
          decision.resolution_reason ?? undefined,
        )),
      );
      item.reported_user = { ...item.reported_user!, status: "SUSPENDED" };
      await notify(
        warnings,
        {
          event_type: "account_status_change",
          recipient_user_id: targetUserId,
          category: "System Activity",
          title: "Your account has been suspended",
          message: publicReason,
          action_url: "/linkbridge/suspended",
        },
        "The suspension notification could not be sent.",
      );
    } else if (decision.resolution_action === "BAN_USER" && targetUserId) {
      const publicReason =
        "Your account has been permanently blocked following a LinkBridge Trust & Safety policy review.";
      warnings.push(
        ...(await changeUserStatus(
          targetUserId,
          "BLOCKED",
          moderator.user_email,
          item.reason_code,
          publicReason,
          decision.resolution_reason ?? undefined,
        )),
      );
      item.reported_user = { ...item.reported_user!, status: "BLOCKED" };
      await notify(
        warnings,
        {
          event_type: "account_status_change",
          recipient_user_id: targetUserId,
          category: "System Activity",
          title: "Your account has been permanently blocked",
          message: publicReason,
          action_url: "/linkbridge/suspended",
        },
        "The permanent block notification could not be sent.",
      );
    }
  } catch {
    failed = true;
    warnings.push("The report was saved, but the moderation action could not be fully confirmed. Please verify the target.");
  }

  if (decision.status !== "UNDER_REVIEW" && item.reporter_user_id) {
    const reportRef = formatReportReference(
      item.reference_no,
      reportRefPrefixForContent(item.target_type),
      item.report_id,
    );
    await notify(
      warnings,
      {
        event_type: "report_reviewed",
        recipient_user_id: item.reporter_user_id,
        category: "System Activity",
        title: "Your report has been reviewed",
        message: `We've finished reviewing your report on "${item.target_title}" . Thank you for helping keep LinkBridge safe.`,
        resolveActionUrl: (portal) => `/linkbridge/${portal}/reports?report=${encodeURIComponent(reportRef)}`,
      },
      "The reporter notification could not be sent.",
    );
  }

  await auditContent(item, update, warnings, failed);
  return { item: { ...item, ...update, moderator }, warnings };
}
