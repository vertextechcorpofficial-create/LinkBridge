export type ReportStatus = "PENDING" | "UNDER_REVIEW" | "DISMISSED" | "ACTIONED";
export type MessageReportScope = "MESSAGE" | "CONVERSATION";
export type MessageReportReasonCode = "SPAM" | "HARASSMENT" | "INAPPROPRIATE_CONTENT" |
  "FRAUD_OR_SCAM" | "OFF_PLATFORM_PAYMENT" | "HATE_SPEECH" | "OTHER";
export type ReviewReportReasonCode = "SPAM" | "FALSE_INFORMATION" | "HARASSMENT" |
  "HATE_SPEECH" | "PERSONAL_INFORMATION" | "CONFIDENTIAL_INFORMATION" | "OFF_TOPIC" |
  "DUPLICATE" | "FRAUDULENT_CONTENT" | "OTHER";
export type MessageReportResolutionAction = "NO_ACTION" | "WARN_USER" | "REMOVE_MESSAGE" | "SUSPEND_USER";
export type ReviewReportResolutionAction = "NO_ACTION" | "KEEP_PUBLISHED" | "HIDE_REVIEW" | "REMOVE_REVIEW";
export type ReviewStatus = "PUBLISHED" | "HIDDEN" | "REMOVED";
export type ReportKind = "messages" | "reviews";

export interface ReportUser {
  user_id: number;
  user_fname: string;
  user_lname: string;
  user_email: string;
  status: string;
}
export interface ReportRow {
  report_id: number;
  reporter_user_id: number;
  report_details: string | null;
  status: ReportStatus;
  reviewed_by_user_id: number | null;
  reviewed_at: string | null;
  resolution_reason: string | null;
  created_at: string;
  updated_at: string;
}
export interface MessageRow extends ReportRow {
  reason_code: MessageReportReasonCode;
  resolution_action: MessageReportResolutionAction | null;
  message_id: number;
  reported_user_id: number;
  conversation_id: number;
  report_scope: MessageReportScope;
}
export interface ReviewRow extends ReportRow {
  reason_code: ReviewReportReasonCode;
  resolution_action: ReviewReportResolutionAction | null;
  review_id: number;
}
interface People {
  reporter: ReportUser | null;
  moderator: ReportUser | null;
}
export interface Conversation {
  conversation_id: number;
  job_id: number | null;
  client_id: number;
  freelancer_id: number;
  conversation_type: string;
  status: string;
}
export interface TranscriptRow {
  message_id: number;
  conversation_id: number;
  sender_id: number;
  message_type: string;
  created_at: string;
  message_content: string | null;
  is_deleted: boolean;
}
export interface ContextMessage extends TranscriptRow {
  is_reported_target: boolean;
  attachments: string[];
}
export interface MessageReportItem extends MessageRow, People {
  reported_user: ReportUser | null;
  conversation: Conversation | null;
  job_title: string | null;
  preview: string | null;
}
export interface MessageReportDetail extends MessageReportItem {
  context_messages: ContextMessage[];
  has_more_context: boolean;
  context_offset: number;
  context_total: number;
}
export interface ReviewSummary {
  review_id: number;
  reviewer_user_id: number;
  company_id: number;
  review_title: string | null;
  overall_rating: number;
  status: ReviewStatus;
  is_anonymous: boolean;
}
export interface CompanyReview extends ReviewSummary {
  job_title: string | null;
  employment_status: string | null;
  review_text: string;
  pros: string | null;
  cons: string | null;
  work_life_balance_rating: number | null;
  compensation_rating: number | null;
  management_rating: number | null;
  career_growth_rating: number | null;
  moderated_by_user_id: number | null;
  moderated_at: string | null;
  moderation_reason: string | null;
  created_at: string;
  updated_at: string;
}
export interface ReviewReportItem extends ReviewRow, People {
  review: ReviewSummary | null;
  company: { company_name: string; company_code: string; company_id: number } | null;
  reviewer: ReportUser | null;
}
export interface ReviewReportDetail extends ReviewReportItem {
  review: CompanyReview | null;
}
export interface ReportCounts {
  all: number;
  pending: number;
  under_review: number;
  actioned: number;
  dismissed: number;
}
export type MessageReportCounts = ReportCounts;
export type ReviewReportCounts = ReportCounts;
export interface ReportsPendingSummary {
  messagesPending: number;
  reviewsPending: number;
  totalPending: number;
}
export interface ReportFilters {
  status: string;
  reason: string;
  scope: string;
  q: string;
  page: number;
  pageSize: number;
}
export interface ReportPage<T> {
  items: T[];
  counts: ReportCounts;
  total: number;
}
