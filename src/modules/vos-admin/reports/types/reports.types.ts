export type ReportStatus = "PENDING" | "UNDER_REVIEW" | "DISMISSED" | "ACTIONED";
export type ReviewDecision = "VALID" | "INVALID" | "INSUFFICIENT_EVIDENCE" | "DUPLICATE";
export type ContentTargetType = "JOB" | "COMPANY" | "PROFILE";
export type ProfileSubtype = "FREELANCER" | "CLIENT" | "SCHOOL_ADMIN";
export type ContentReportSource = "USER" | "AI_POLICY_CHECK";
export type ReportSeverity = "LOW" | "MEDIUM" | "HIGH";
export type ContentReportReasonCode =
  | "FINANCIAL_SCAM" | "UPFRONT_PAYMENT" | "FAKE_JOB" | "CREDENTIAL_THEFT"
  | "SUSPICIOUS_RECRUITMENT" | "MISLEADING_SALARY" | "DISCRIMINATION"
  | "MISLEADING_DESCRIPTION" | "DUPLICATE" | "FRAUDULENT_COMPANY" | "IMPERSONATION"
  | "UNAUTHORIZED_BUSINESS" | "FALSE_INFORMATION" | "INAPPROPRIATE_CONTENT"
  | "FAKE_IDENTITY" | "FRAUD" | "HARASSMENT" | "HATE_SPEECH" | "FALSE_CREDENTIALS"
  | "SPAM" | "OTHER" | "AI_POLICY_FLAG";
export type ContentReportResolutionAction =
  | "NO_ACTION" | "WARN_USER" | "CLOSE_JOB" | "HIDE_COMPANY" | "SUSPEND_COMPANY"
  | "RESTRICT_USER" | "SUSPEND_USER" | "BAN_USER";
export type MessageReportScope = "MESSAGE" | "CONVERSATION";
export type MessageReportReasonCode = "SPAM" | "HARASSMENT" | "INAPPROPRIATE_CONTENT" |
  "FRAUD_OR_SCAM" | "OFF_PLATFORM_PAYMENT" | "HATE_SPEECH" | "OTHER";
export type ReviewReportReasonCode = "SPAM" | "FALSE_INFORMATION" | "HARASSMENT" |
  "HATE_SPEECH" | "PERSONAL_INFORMATION" | "CONFIDENTIAL_INFORMATION" | "OFF_TOPIC" |
  "DUPLICATE" | "FRAUDULENT_CONTENT" | "OTHER";
export type MessageReportResolutionAction = "NO_ACTION" | "WARN_USER" | "REMOVE_MESSAGE" | "SUSPEND_USER";
export type ReviewReportResolutionAction = "NO_ACTION" | "KEEP_PUBLISHED" | "HIDE_REVIEW" | "REMOVE_REVIEW";
export type ReviewStatus = "PUBLISHED" | "HIDDEN" | "REMOVED";
export type ReportKind = "messages" | "reviews" | "content";

export interface ReportUser {
  user_id: number;
  user_fname: string;
  user_lname: string;
  user_email: string;
  status: string;
}
export interface ReportRow {
  report_id: number;
  reference_no?: string | null;
  reporter_user_id: number | null;
  report_details: string | null;
  content_snapshot?: Record<string, unknown> | null;
  status: ReportStatus;
  review_decision?: ReviewDecision | null;
  admin_response?: string | null;
  reviewed_by_user_id: number | null;
  reviewed_at: string | null;
  resolution_reason: string | null;
  created_at: string;
  updated_at: string;
}
export interface MessageRow extends ReportRow {
  reporter_user_id: number;
  reason_code: MessageReportReasonCode;
  resolution_action: MessageReportResolutionAction | null;
  message_id: number;
  reported_user_id: number;
  conversation_id: number;
  report_scope: MessageReportScope;
}
export interface ReviewRow extends ReportRow {
  reporter_user_id: number;
  reason_code: ReviewReportReasonCode;
  resolution_action: ReviewReportResolutionAction | null;
  review_id: number;
}
export interface ContentReportRow extends ReportRow {
  target_type: ContentTargetType;
  target_id: number;
  target_subtype: ProfileSubtype | null;
  source: ContentReportSource;
  reported_user_id: number | null;
  company_id: number | null;
  reason_code: ContentReportReasonCode;
  severity: ReportSeverity;
  content_snapshot: Record<string, unknown>;
  ai_policy_score: number | null;
  ai_policy_flags: {
    category?: string;
    matched_rules?: string[];
    summary?: string;
    model_id?: string;
  } | null;
  resolution_action: ContentReportResolutionAction | null;
  open_report_key: string | null;
}
export interface JobPolicyCheckRow {
  check_id: number;
  job_id: number;
  actor_user_id: number | null;
  trigger_event: "CREATE" | "UPDATE";
  content_hash: string;
  model_id: string;
  risk_score: number | null;
  risk_level: "CLEAR" | "MEDIUM" | "HIGH" | "UNAVAILABLE";
  category: string | null;
  matched_rules: string[] | null;
  summary: string | null;
  report_id: number | null;
  created_at: string;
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
  snapshot_messages?: Array<{
    message_id: number;
    sender_id: number;
    message_type: string;
    created_at: string;
    is_deleted: boolean;
    message_content: string | null;
  }> | null;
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
export interface ContentReportItem extends ContentReportRow, People {
  reported_user: ReportUser | null;
  target_title: string;
  target_subtitle: string | null;
  target_status: string | null;
  target_url: string | null;
}
export interface ContentReportDetail extends ContentReportItem {
  live_content: Record<string, unknown> | null;
  policy_check: JobPolicyCheckRow | null;
}
export interface MyReportSummary {
  id: string;
  reference_no: string;
  report_id: number;
  target_type: "JOB" | "COMPANY" | "PROFILE" | "MESSAGE" | "CONVERSATION" | "REVIEW";
  target_title: string;
  reason_code: string;
  reason_label: string;
  report_details: string | null;
  status: ReportStatus;
  review_decision: ReviewDecision | null;
  admin_response: string | null;
  created_at: string;
  reviewed_at: string | null;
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
  jobsPending: number;
  companiesPending: number;
  profilesPending: number;
  messagesPending: number;
  reviewsPending: number;
  totalPending: number;
}
export interface ReportFilters {
  status: string;
  reason: string;
  scope: string;
  severity?: string;
  source?: string;
  target_type?: string;
  q: string;
  page: number;
  pageSize: number;
}
export interface ReportPage<T> {
  items: T[];
  counts: ReportCounts;
  total: number;
}
export interface ReportResponseTemplate {
  template_id: number;
  template_key: string;
  title: string;
  body: string;
  suggested_status: "ACTIONED" | "DISMISSED";
  suggested_decision: ReviewDecision;
  is_active: boolean;
  sort_order: number;
  created_by_user_id: number | null;
  updated_by_user_id: number | null;
  created_at: string;
  updated_at: string;
}
