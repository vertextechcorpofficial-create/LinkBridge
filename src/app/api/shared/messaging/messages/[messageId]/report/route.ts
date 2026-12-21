import { NextRequest } from "next/server";
import { json } from "@/lib/server/route";
import { authenticateRequest } from "@/lib/authenticated-session";
import { getPHTimeString } from "@/lib/utils";
import { safeErrorMessage } from "@/lib/api-error";
import { createAuditRecordStrictRepo } from "@/modules/vos-admin/audit-trail/services/audit.repo";
import { captureMessageReportSnapshot } from "@/modules/vos-admin/reports/services/snapshot.service";
import { formatReportReference, generateReportReferenceNo } from "@/modules/vos-admin/reports/services/report-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DIRECTUS_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");
const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN;

function getHeaders(): Record<string, string> {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (DIRECTUS_TOKEN) h["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;
  return h;
}

// POST: Report an abusive/scam message or conversation
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ messageId: string }> }
) {
  try {
    const { messageId } = await params;
    const msgIdNum = Number(messageId);

    const session = await authenticateRequest(req);
    if (!session?.userId) {
      return json({ error: "Unauthorized." }, 401);
    }

    const reporterUserId = Number(session.userId);

    const body = await req.json().catch(() => ({}));
    const { reason_code, report_details, conversation_id } = body ?? {};
    if (!Number.isSafeInteger(msgIdNum) || msgIdNum < 0 ||
        (report_details != null && typeof report_details !== "string")) {
      return json({ error: "Invalid message or report details." }, 400);
    }
    const trimmedDetails = typeof report_details === "string" ? report_details.trim() : "";
    if (trimmedDetails.length > 2000) {
      return json({ error: "Additional details must be 2,000 characters or fewer." }, 400);
    }

    // Validate reason_code against allowed enum
    const ALLOWED_REASONS = [
      "SPAM",
      "HARASSMENT",
      "INAPPROPRIATE_CONTENT",
      "FRAUD_OR_SCAM",
      "OFF_PLATFORM_PAYMENT",
      "HATE_SPEECH",
      "OTHER",
    ];
    if (!reason_code || !ALLOWED_REASONS.includes(reason_code)) {
      return json({ error: "A valid report reason is required." }, 400);
    }

    let targetMessageId = msgIdNum > 0 ? msgIdNum : 0;
    // Body ids are only a hint; the conversation is always resolved from stored
    // data so a caller cannot point a report at a thread it isn't part of.
    let targetConversationId = Number(conversation_id) > 0 ? Number(conversation_id) : 0;
    let senderId: number | undefined;

    // If messageId is provided, its own conversation wins over the body value.
    if (targetMessageId > 0) {
      const msgRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_message/${targetMessageId}?fields=message_id,conversation_id,sender_id`,
        { headers: getHeaders(), cache: "no-store" }
      );
      if (!msgRes.ok) {
        return json({ error: "Message not found." }, 404);
      }
      const msgData = (await msgRes.json())?.data;
      if (!msgData) {
        return json({ error: "Message not found." }, 404);
      }
      targetConversationId = Number(msgData.conversation_id);
      senderId = Number(msgData.sender_id);
    }

    if (!Number.isSafeInteger(targetConversationId) || targetConversationId <= 0) {
      return json(
        { error: "Cannot submit report: invalid conversation ID." }, 400);
    }

    // Membership gate: only the two parties of the thread may report in it.
    const convRes = await fetch(
      `${DIRECTUS_BASE}/items/vs_conversation/${targetConversationId}?fields=conversation_id,client_id,freelancer_id`,
      { headers: getHeaders(), cache: "no-store" }
    );
    if (!convRes.ok) {
      return json({ error: "Conversation not found." }, 404);
    }
    const convData = (await convRes.json())?.data;
    if (
      !convData ||
      (Number(convData.client_id) !== reporterUserId &&
        Number(convData.freelancer_id) !== reporterUserId)
    ) {
      return json(
        { error: "Forbidden: You are not a participant in this conversation." }, 403);
    }
    const counterpartId =
      reporterUserId === Number(convData.client_id)
        ? Number(convData.freelancer_id)
        : Number(convData.client_id);

    if (senderId !== undefined && senderId !== counterpartId) {
      return json({ error: "Only the other participant's messages can be reported." }, 400);
    }

    // A conversation report needs an anchor even if the reporter wrote last.
    if (!targetMessageId) {
      const msgRes = await fetch(
        `${DIRECTUS_BASE}/items/vs_message?filter[conversation_id][_eq]=${targetConversationId}&sort=-message_id&limit=1&fields=message_id`,
        { headers: getHeaders(), cache: "no-store" }
      );
      if (!msgRes.ok) {
        return json(
          { error: "Cannot submit report: no valid message found in this conversation." }, 400);
      }
      const list = (await msgRes.json())?.data ?? [];
      if (list.length > 0) {
        targetMessageId = Number(list[0].message_id);
      }
    }

    if (!targetMessageId || targetMessageId <= 0) {
      return json(
        { error: "Cannot submit report: no valid message found in this conversation." }, 400);
    }

    // A two-party thread has exactly one reportable user: the other participant.
    if (!counterpartId || counterpartId <= 0 || counterpartId === reporterUserId) {
      return json(
        { error: "Cannot submit report: could not resolve reported user." }, 400);
    }

    const reportScope = msgIdNum > 0 ? "MESSAGE" : "CONVERSATION";

    // Application-level duplicate check using simple _eq filters + explicit JS checks
    // (immune to Directus ignoring _in or newly-migrated column filters in query strings):
    // - MESSAGE: 1 report per specific chat bubble per reporter
    // - CONVERSATION: allow repeat reports once prior report is ACTIONED or DISMISSED;
    //   block only while a PENDING / UNDER_REVIEW conversation report is still open.
    const existingRes = await fetch(
      `${DIRECTUS_BASE}/items/vs_message_report?filter[conversation_id][_eq]=${targetConversationId}&filter[reporter_user_id][_eq]=${reporterUserId}&fields=report_id,message_id,report_scope,status&limit=100`,
      { headers: getHeaders(), cache: "no-store" }
    ).catch(() => null);

    if (existingRes?.ok) {
      const existingRows = (await existingRes.json().catch(() => null))?.data;
      if (Array.isArray(existingRows)) {
        const hasBlockingDuplicate = existingRows.some((row: Record<string, unknown>) => {
          const rowScope =
            typeof row.report_scope === "string" ? row.report_scope.toUpperCase() : "MESSAGE";
          const rowStatus =
            typeof row.status === "string" ? row.status.toUpperCase() : "";
          if (reportScope === "CONVERSATION") {
            return (
              rowScope === "CONVERSATION" &&
              (rowStatus === "PENDING" || rowStatus === "UNDER_REVIEW")
            );
          }
          return rowScope === "MESSAGE" && Number(row.message_id) === targetMessageId;
        });

        if (hasBlockingDuplicate) {
          return json(
            {
              error:
                reportScope === "CONVERSATION"
                  ? "You already have an open report for this conversation. You can submit another once it has been reviewed."
                  : "You have already reported this message.",
            },
            409
          );
        }
      }
    }

    const now = getPHTimeString();
    const contentSnapshot = await captureMessageReportSnapshot(
      targetConversationId,
      targetMessageId,
      reportScope,
    ).catch(() => null);

    const referencePrefix = reportScope === "CONVERSATION" ? "CNV" : "MSG";
    const generatedRef = generateReportReferenceNo(referencePrefix);

    // Prepare report payload matching vs_message_report schema
    const reportPayload: Record<string, unknown> = {
      reference_no: generatedRef,
      message_id: targetMessageId,
      conversation_id: targetConversationId,
      report_scope: reportScope,
      reporter_user_id: reporterUserId,
      reported_user_id: counterpartId,
      reason_code,
      report_details: report_details?.trim() || null,
      ...(contentSnapshot ? { content_snapshot: contentSnapshot } : {}),
      status: "PENDING",
      created_at: now,
    };

    // Post to Directus vs_message_report
    const insert = () => fetch(`${DIRECTUS_BASE}/items/vs_message_report`, {
      method: "POST",
      headers: getHeaders(),
      body: JSON.stringify(reportPayload),
    });

    let postRes = await insert();
    let errText = postRes.ok ? "" : await postRes.text();
    if (!postRes.ok && /reference_no/i.test(errText) && !/RECORD_NOT_UNIQUE|Duplicate entry/i.test(errText)) {
      delete reportPayload.reference_no;
      postRes = await insert();
      errText = postRes.ok ? "" : await postRes.text();
    }
    if (!postRes.ok && /content_snapshot/i.test(errText) && !/RECORD_NOT_UNIQUE|Duplicate entry/i.test(errText)) {
      delete reportPayload.content_snapshot;
      postRes = await insert();
      errText = postRes.ok ? "" : await postRes.text();
    }
    if (!postRes.ok && /report_scope/i.test(errText) && !/RECORD_NOT_UNIQUE|Duplicate entry/i.test(errText)) {
      delete reportPayload.report_scope;
      postRes = await insert();
      errText = postRes.ok ? "" : await postRes.text();
    }
    if (!postRes.ok) {
      console.warn(
        "[POST /api/shared/messaging/messages/[id]/report] Directus insert failed:",
        postRes.status,
        errText
      );
      const isUniqueViolation =
        errText.includes("RECORD_NOT_UNIQUE") || errText.includes("Duplicate entry");

      if (
        errText.includes("uq_msg_report_open_conv_user") ||
        errText.includes("open_conv_report_key")
      ) {
        return json(
          {
            error:
              "You already have an open report for this conversation. You can submit another once it has been reviewed.",
          },
          409
        );
      }
      if (
        errText.includes("uq_msg_report_bubble_user") ||
        errText.includes("bubble_report_key")
      ) {
        return json({ error: "You have already reported this message." }, 409);
      }
      if (isUniqueViolation) {
        return json(
          {
            error:
              reportScope === "CONVERSATION"
                ? "Could not submit repeat conversation report because the old unique index is still active in the database or Directus cache."
                : "You have already reported this message.",
          },
          409
        );
      }
      return json(
        { error: "Failed to submit report. Please try again later." }, postRes.status >= 400 && postRes.status < 600 ? postRes.status : 500);
    }

    const createdJson = await postRes.json().catch(() => null);
    const createdReportId = createdJson?.data?.report_id;
    const savedReferenceNo = formatReportReference(
      createdJson?.data?.reference_no ?? (reportPayload.reference_no as string | undefined),
      referencePrefix,
      createdReportId ?? targetMessageId,
    );

    await createAuditRecordStrictRepo({
      event_type: "MESSAGE_REPORT_CREATED",
      event_category: "TRUST_SAFETY",
      action: "SUBMIT",
      status: "SUCCESS",
      actor_type: "USER",
      actor_user_id: reporterUserId,
      resource_type: "MESSAGE_REPORT",
      resource_id: String(createdReportId ?? targetMessageId),
      reason: reason_code,
      new_values: {
        reference_no: savedReferenceNo,
        message_id: targetMessageId,
        conversation_id: targetConversationId,
        report_scope: reportScope,
        reported_user_id: counterpartId,
        reason_code,
      },
    }).catch((err) => {
      console.error("[POST /api/shared/messaging/messages/[id]/report] Audit write failed:", err);
    });

    return json({
      success: true,
      report_id: createdReportId,
      reference_no: savedReferenceNo,
      message: "Thank you. Your report has been submitted and will be reviewed by our moderation team.",
    });
  } catch (err: unknown) {
    const message = safeErrorMessage(err, "Internal server error");
    console.error("Error in POST /api/shared/messaging/messages/[messageId]/report:", message);
    return json({ error: message }, 500);
  }
}
