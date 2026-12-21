// src/modules/vos-admin/career-fairs/types/admin-career-fairs.types.ts

export type AdminCareerFairHostType = "SCHOOL" | "PLATFORM";

export type AdminCareerFairAccessScope = "INSTITUTION_EXCLUSIVE" | "PUBLIC";

export type AdminCareerFairEventFormat = "ONLINE" | "ONSITE" | "HYBRID";

export type AdminCareerFairEventStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "REGISTRATION_OPEN"
  | "LIVE"
  | "COMPLETED"
  | "CANCELLED";

export type AdminCareerFairBoothStatus =
  | "INVITED"
  | "APPLIED"
  | "APPROVED"
  | "ACTIVE"
  | "WITHDRAWN";

export type AdminCareerFairEmployerInviteStatus =
  | "PENDING"
  | "ACCEPTED"
  | "DECLINED"
  | "REVOKED"
  | "EXPIRED";

export type AdminCareerFairQueueMode = "TIME_SLOTTED" | "FIRST_COME";

export type AdminCareerFairMeetingFormat = "ONLINE" | "ONSITE" | "PHONE";

export type AdminHostScopeFilter = "ALL" | "PLATFORM" | "SCHOOL";

export interface AdminCareerFairEvent {
  event_id: number;
  host_type: AdminCareerFairHostType;
  host_school_id: number | null;
  title: string;
  slug: string;
  description: string | null;
  banner_file_id: string | null;
  access_scope: AdminCareerFairAccessScope;
  event_format: AdminCareerFairEventFormat;
  venue_address: string | null;
  meeting_url: string | null;
  external_registration_url: string | null;
  registration_opens_at: string;
  starts_at: string;
  ends_at: string;
  timezone: string;
  max_booths: number | null;
  max_attendees: number | null;
  event_status: AdminCareerFairEventStatus;
  cancel_reason: string | null;
  created_by_user_id: number;
  created_at: string;
  updated_at: string;
}

export interface AdminEventTurnoutSummary {
  totalBoothRecords: number;
  invitedBooths: number;
  appliedBooths: number;
  approvedBooths: number;
  activeBooths: number;
  withdrawnBooths: number;
  totalStudentRecords: number;
  invitedStudents: number;
  registeredStudents: number;
  attendedStudents: number;
  cancelledStudents: number;
}

export interface AdminCareerFairEventWithStats extends AdminCareerFairEvent {
  host_school_name: string | null;
  turnout: AdminEventTurnoutSummary;
  allowedNextStatuses: AdminCareerFairEventStatus[];
}

export interface AdminCareerFairBoothItem {
  booth_id: number;
  event_id: number;
  company_id: number;
  booth_title: string;
  booth_description: string | null;
  queue_mode: AdminCareerFairQueueMode;
  meeting_format: AdminCareerFairMeetingFormat;
  external_meeting_url: string | null;
  onsite_booth_location: string | null;
  booth_status: AdminCareerFairBoothStatus;
  invitation_note: string | null;
  review_remarks: string | null;
  withdrawal_reason: string | null;
  invited_by_user_id: number | null;
  approved_by_user_id: number | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
  company_name: string;
  company_logo: string | null;
  company_city: string | null;
  company_province: string | null;
  company_verification_status: string;
  company_is_active: boolean;
  active_jobs_count: number;
}

export interface AdminCareerFairEmployerInviteItem {
  invite_id: number;
  event_id: number;
  company_id: number;
  invite_token: string;
  invitation_note: string | null;
  meeting_format: AdminCareerFairMeetingFormat;
  queue_mode: AdminCareerFairQueueMode;
  invite_status: AdminCareerFairEmployerInviteStatus;
  invited_by_user_id: number | null;
  responded_by_user_id: number | null;
  responded_at: string | null;
  decline_reason: string | null;
  booth_id: number | null;
  created_at: string;
  updated_at: string;
  company_name: string;
  company_logo: string | null;
  company_city: string | null;
  company_province: string | null;
  active_jobs_count: number;
}

export interface AdminVerifiedEmployerCandidate {
  company_id: number;
  company_name: string;
  company_code: string;
  company_logo: string | null;
  company_city: string | null;
  company_province: string | null;
  company_email: string;
  verification_status: string;
  is_active: boolean;
  active_jobs_count: number;
  sample_job_titles: string[];
  existing_booth_status: AdminCareerFairBoothStatus | null;
}

export interface AdminCareerFairsSummary {
  platformFairs: number;
  schoolFairs: number;
  activeOrUpcoming: number;
  confirmedBooths: number;
}

export interface AdminCareerFairsListResponse {
  timeZone: string;
  events: AdminCareerFairEventWithStats[];
  summary: AdminCareerFairsSummary;
}
