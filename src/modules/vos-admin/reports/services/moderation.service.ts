import type { AuthenticatedSession } from "@/lib/authenticated-session";
import { createNotification } from "@/lib/notifications";
import { badRequest, forbidden, HttpError, toId } from "@/lib/server/route";
import { getPHTimeString } from "@/lib/utils";
import { LOGIN_ELIGIBLE_ACCOUNT_STATUSES } from "@/lib/status-validator";
import { changeUserStatus } from "../../account-status-management/services/account-status.service";
import { createAuditRecordStrictRepo } from "../../audit-trail/services/audit.repo";
import type { MessageReportItem, ReviewReportItem, ReportUser } from "../types/reports.types";
import { patchMessageReportRepo, softDeleteMessagesRepo, verifyMessageTargets } from "./message-reports.repo";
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

async function notify(warnings: string[], params: Parameters<typeof createNotification>[0], warning: string) {
  const sent = await createNotification(params).catch(() => false);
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
        status: update.status, resolution_action: update.resolution_action, reason_code: item.reason_code,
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
    status: decision.status, resolution_action: decision.resolution_action,
    resolution_reason: decision.resolution_reason, reviewed_by_user_id: adminId,
    reviewed_at: now, updated_at: now,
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
        ? `Your ${scopeLabel} regarding ${targetName} (Report #${item.report_id}) has been reviewed.`
        : `Your ${scopeLabel} (Report #${item.report_id}) has been reviewed.`;
    } else if ("review_id" in item) {
      const companyName = item.company?.company_name?.trim() || "";
      summary = companyName
        ? `Your company review report on ${companyName} (Report #${item.report_id}) has been reviewed.`
        : `Your company review report (Report #${item.report_id}) has been reviewed.`;
    }

    await notify(warnings, {
      event_type: "report_reviewed", recipient_user_id: item.reporter_user_id, category: "System Activity",
      title: "Your report has been reviewed", message: `${summary} Thank you for helping keep LinkBridge safe.`,
    }, "The reporter notification could not be sent.");
  }
  await audit(item, update, warnings, failed, targets);
  return { item: { ...item, ...update, moderator }, warnings };
}
