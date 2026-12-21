// src/modules/school-admin/career-fairs/types/career-fairs.types.ts

export type CareerFairHostType = "SCHOOL" | "PLATFORM";

export type CareerFairAccessScope = "INSTITUTION_EXCLUSIVE" | "PUBLIC";

export type CareerFairEventFormat = "ONLINE" | "ONSITE" | "HYBRID";

export type CareerFairEventStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "REGISTRATION_OPEN"
  | "LIVE"
  | "COMPLETED"
  | "CANCELLED";

export type CareerFairBoothStatus =
  | "INVITED"
  | "APPLIED"
  | "APPROVED"
  | "ACTIVE"
  | "WITHDRAWN";

export type CareerFairQueueMode = "TIME_SLOTTED" | "FIRST_COME";

export type CareerFairMeetingFormat = "ONLINE" | "ONSITE" | "PHONE";

export type CareerFairRsvpStatus =
  | "INVITED"
  | "REGISTERED"
  | "ATTENDED"
  | "CANCELLED";

export type CareerFairEmployerInviteStatus =
  | "PENDING"
  | "ACCEPTED"
  | "DECLINED"
  | "REVOKED"
  | "EXPIRED";

/**
 * Raw / normalized record for `vs_career_fair_event`.
 * All DATETIME strings represent Asia/Manila (UTC+8).
 */
export interface CareerFairEvent {
  event_id: number;
  host_type: CareerFairHostType;
  host_school_id: number | null;
  title: string;
  slug: string;
  description: string | null;
  banner_file_id: string | null;
  access_scope: CareerFairAccessScope;
  event_format: CareerFairEventFormat;
  venue_address: string | null;
  meeting_url: string | null;
  external_registration_url: string | null;
  target_course_ids: number[] | null;
  target_school_years: string[] | null;
  include_alumni: boolean;
  registration_opens_at: string;
  starts_at: string;
  ends_at: string;
  timezone: string;
  max_booths: number | null;
  max_attendees: number | null;
  event_status: CareerFairEventStatus;
  cancel_reason: string | null;
  created_by_user_id: number;
  created_at: string;
  updated_at: string;
}

export interface EventTurnoutSummary {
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

export interface CareerFairEventWithStats extends CareerFairEvent {
  turnout: EventTurnoutSummary;
  allowedNextStatuses: CareerFairEventStatus[];
}

/**
 * Record for `vs_career_fair_booth` enriched with company metadata.
 */
export interface CareerFairBoothItem {
  booth_id: number;
  event_id: number;
  company_id: number;
  booth_title: string;
  booth_description: string | null;
  queue_mode: CareerFairQueueMode;
  meeting_format: CareerFairMeetingFormat;
  external_meeting_url: string | null;
  onsite_booth_location: string | null;
  booth_status: CareerFairBoothStatus;
  invitation_note: string | null;
  review_remarks: string | null;
  withdrawal_reason: string | null;
  invited_by_user_id: number | null;
  approved_by_user_id: number | null;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
  // Enriched company profile details
  company_name: string;
  company_logo: string | null;
  company_city: string | null;
  company_province: string | null;
  company_verification_status: string;
  company_is_active: boolean;
  active_jobs_count: number;
}

/**
 * Record for `vs_career_fair_employer_invite` enriched with company metadata.
 */
export interface CareerFairEmployerInviteItem {
  invite_id: number;
  event_id: number;
  company_id: number;
  invite_token: string;
  invitation_note: string | null;
  meeting_format: CareerFairMeetingFormat;
  queue_mode: CareerFairQueueMode;
  invite_status: CareerFairEmployerInviteStatus;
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

export interface ClientEmployerInviteView {
  invite: CareerFairEmployerInviteItem;
  event: {
    event_id: number;
    title: string;
    description: string | null;
    access_scope: CareerFairAccessScope;
    event_format: CareerFairEventFormat;
    venue_address: string | null;
    meeting_url: string | null;
    external_registration_url: string | null;
    registration_opens_at: string;
    starts_at: string;
    ends_at: string;
    timezone: string;
    event_status: CareerFairEventStatus;
    max_booths: number | null;
  };
  school: {
    school_id: number;
    school_name: string;
    city_municipality: string | null;
    province: string | null;
  } | null;
}

export interface StudentCareerFairInviteView {
  event: {
    event_id: number;
    title: string;
    description: string | null;
    access_scope: CareerFairAccessScope;
    event_format: CareerFairEventFormat;
    venue_address: string | null;
    meeting_url: string | null;
    external_registration_url: string | null;
    registration_opens_at: string;
    starts_at: string;
    ends_at: string;
    timezone: string;
    event_status: CareerFairEventStatus;
    max_attendees: number | null;
  };
  school: {
    school_id: number;
    school_name: string;
    city_municipality: string | null;
    province: string | null;
  } | null;
  rsvp: {
    rsvp_id: number;
    rsvp_status: CareerFairRsvpStatus;
    invited_at: string | null;
    registered_at: string | null;
  } | null;
  canRegister: boolean;
  spotsRemaining: number | null;
}

/**
 * Verified employer directory item eligible to be invited to host a booth.
 */
export interface VerifiedEmployerCandidate {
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
  existing_booth_status: CareerFairBoothStatus | null;
}

/**
 * Record for `vs_career_fair_rsvp`.
 */
export interface CareerFairRsvpRecord {
  rsvp_id: number;
  event_id: number;
  student_id: number | null;
  user_id: number | null;
  rsvp_status: CareerFairRsvpStatus;
  invited_at: string | null;
  registered_at: string | null;
  first_checked_in_at: string | null;
  created_at: string;
}

export interface StudentCohortFilterInput {
  course_ids?: number[] | null;
  school_years?: string[] | null;
  include_alumni?: boolean;
}

export interface CohortPreviewStudent {
  student_id: number;
  registered_user_id: number;
  first_name: string;
  last_name: string;
  email: string;
  school_course_id: number | null;
  course_name: string | null;
  school_year: string | null;
  is_alumni: boolean;
  rsvp_status: CareerFairRsvpStatus | null;
}

export interface CohortGroupSummary {
  group_key: string;
  course_id: number | null;
  course_name: string;
  school_year: string;
  eligible_count: number;
  alumni_count: number;
  invited_count: number;
  registered_count: number;
  attended_count: number;
  uninvited_count: number;
}

export interface StudentCohortOverview {
  eligibleRegisteredCount: number;
  alreadyInvitedOrRegisteredCount: number;
  newlyInvitableCount: number;
  skippedUnregisteredCount: number;
  availableCourses: Array<{ school_course_id: number; course_name: string; course_code: string | null }>;
  availableSchoolYears: string[];
  turnout: Pick<
    EventTurnoutSummary,
    "totalStudentRecords" | "invitedStudents" | "registeredStudents" | "attendedStudents" | "cancelledStudents"
  >;
  cohortBreakdown: CohortGroupSummary[];
}

export interface SchoolGateStatus {
  schoolId: number;
  schoolName: string;
  verificationStatus: string;
  isActive: boolean;
  canManageEvents: boolean;
  gateReason: string | null;
}

export interface SchoolCareerFairsListResponse {
  timeZone: string;
  schoolGate: SchoolGateStatus;
  events: CareerFairEventWithStats[];
  availableCourses: Array<{ school_course_id: number; course_name: string; course_code: string | null }>;
  availableSchoolYears: string[];
}
