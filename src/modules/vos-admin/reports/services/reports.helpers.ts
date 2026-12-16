import { z } from "zod";
import type {
  MessageReportReasonCode, MessageReportResolutionAction, ReportStatus, ReviewReportReasonCode,
  ReviewReportResolutionAction, ReviewStatus, TranscriptRow,
} from "../types/reports.types";

export const REPORT_STATUS_META = {
  PENDING: "Pending", UNDER_REVIEW: "Under review", ACTIONED: "Actioned", DISMISSED: "Dismissed",
} satisfies Record<ReportStatus, string>;
export const MESSAGE_REASON_META = {
  SPAM: "Spam", HARASSMENT: "Harassment", INAPPROPRIATE_CONTENT: "Inappropriate content",
  FRAUD_OR_SCAM: "Fraud or scam", OFF_PLATFORM_PAYMENT: "Off-platform payment",
  HATE_SPEECH: "Hate speech", OTHER: "Other",
} satisfies Record<MessageReportReasonCode, string>;
export const REVIEW_REASON_META = {
  SPAM: "Spam", FALSE_INFORMATION: "False information", HARASSMENT: "Harassment",
  HATE_SPEECH: "Hate speech", PERSONAL_INFORMATION: "Personal information",
  CONFIDENTIAL_INFORMATION: "Confidential information", OFF_TOPIC: "Off topic",
  DUPLICATE: "Duplicate", FRAUDULENT_CONTENT: "Fraudulent content", OTHER: "Other",
} satisfies Record<ReviewReportReasonCode, string>;
export const MESSAGE_ACTION_META = {
  NO_ACTION: "No action", WARN_USER: "Warn user", REMOVE_MESSAGE: "Remove message", SUSPEND_USER: "Suspend user",
} satisfies Record<MessageReportResolutionAction, string>;
export const REVIEW_ACTION_META = {
  NO_ACTION: "No action", KEEP_PUBLISHED: "Keep published", HIDE_REVIEW: "Hide review", REMOVE_REVIEW: "Remove review",
} satisfies Record<ReviewReportResolutionAction, string>;
export const REVIEW_TARGET_STATUS: Record<ReviewReportResolutionAction, ReviewStatus | null> = {
  NO_ACTION: null, KEEP_PUBLISHED: "PUBLISHED", HIDE_REVIEW: "HIDDEN", REMOVE_REVIEW: "REMOVED",
};

const decision = z.strictObject({
  status: z.enum(["UNDER_REVIEW", "ACTIONED", "DISMISSED"]),
  resolution_reason: z.string().max(500).trim().nullish().transform(value => value || null),
});
function validDecision(input: { status: string; resolution_action: string; resolution_reason: string | null }) {
  return (input.status === "UNDER_REVIEW" || !!input.resolution_reason) &&
    (input.status === "ACTIONED" || input.resolution_action === "NO_ACTION");
}
const decisionError = "Give a reason to resolve a report. Only actioned reports can apply moderation.";
const messagePatch = decision.extend({
  resolution_action: z.enum(["NO_ACTION", "WARN_USER", "REMOVE_MESSAGE", "SUSPEND_USER"]).default("NO_ACTION"),
  target_message_ids: z.array(z.number().int().positive()).min(1).max(200).optional(),
}).refine(validDecision, decisionError).refine(
  data => !data.target_message_ids || (data.resolution_action === "REMOVE_MESSAGE" &&
    new Set(data.target_message_ids).size === data.target_message_ids.length),
  "Choose distinct messages only when removing messages."
);
const reviewPatch = decision.extend({
  resolution_action: z.enum(["NO_ACTION", "KEEP_PUBLISHED", "HIDE_REVIEW", "REMOVE_REVIEW"]).default("NO_ACTION"),
}).refine(validDecision, decisionError).transform(data => ({
  ...data, reviewStatus: REVIEW_TARGET_STATUS[data.resolution_action],
}));
export const validateMessageReportPatch = (input: unknown) => messagePatch.safeParse(input);
export const validateReviewReportPatch = (input: unknown) => reviewPatch.safeParse(input);

export function buildConversationContextWindow(
  messages: TranscriptRow[], targetMessageId: number, limit: number,
  decrypt: (content: string | null, conversationId: number) => string | null,
) {
  const sorted = [...messages].sort((a, b) =>
    (Date.parse(a.created_at) || 0) - (Date.parse(b.created_at) || 0) || a.message_id - b.message_id
  );
  const index = sorted.findIndex(m => m.message_id === targetMessageId);
  const start = Math.max(0, Math.min(sorted.length - limit, index < 0 ? sorted.length : index - Math.floor(limit / 2)));
  return sorted.slice(start, start + limit).map(m => ({
    ...m,
    message_content: decrypt(m.message_content, m.conversation_id),
    is_reported_target: m.message_id === targetMessageId,
  }));
}
