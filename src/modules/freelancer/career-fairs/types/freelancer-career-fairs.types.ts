// src/modules/freelancer/career-fairs/types/freelancer-career-fairs.types.ts

export type FreelancerCareerFairHostType = "SCHOOL" | "PLATFORM";

export type FreelancerCareerFairAccessScope = "INSTITUTION_EXCLUSIVE" | "PUBLIC";

export type FreelancerCareerFairFormat = "ONLINE" | "ONSITE" | "HYBRID";

export type FreelancerCareerFairEventStatus =
  | "DRAFT"
  | "PUBLISHED"
  | "REGISTRATION_OPEN"
  | "LIVE"
  | "COMPLETED"
  | "CANCELLED";

export type FreelancerRsvpStatus =
  | "INVITED"
  | "REGISTERED"
  | "ATTENDED"
  | "CANCELLED";

export type FreelancerBoothFormat = "ONLINE" | "ONSITE" | "HYBRID";

export interface FreelancerCareerFairHostInfo {
  hostType: FreelancerCareerFairHostType;
  displayName: string;
  schoolId: number | null;
  cityMunicipality: string | null;
  province: string | null;
}

export interface FreelancerRsvpRecord {
  rsvp_id: number;
  rsvp_status: FreelancerRsvpStatus;
  invited_at: string | null;
  registered_at: string | null;
  first_checked_in_at: string | null;
}

export interface FreelancerCareerFairHubItem {
  event_id: number;
  slug: string;
  title: string;
  summary: string | null;
  access_scope: FreelancerCareerFairAccessScope;
  event_format: FreelancerCareerFairFormat;
  venue_address: string | null;
  registration_opens_at: string;
  starts_at: string;
  ends_at: string;
  timezone: string;
  event_status: FreelancerCareerFairEventStatus;
  cancel_reason: string | null;
  max_booths: number | null;
  max_attendees: number | null;
  host: FreelancerCareerFairHostInfo;
  rsvp: FreelancerRsvpRecord | null;
  confirmedBoothCount: number;
  registeredCount: number;
  spotsRemaining: number | null;
}

export interface FreelancerCareerFairsHubSummary {
  totalEligible: number;
  myRsvps: number;
  invitedPending: number;
  liveNow: number;
}

export interface FreelancerCareerFairsHubResponse {
  timeZone: string;
  summary: FreelancerCareerFairsHubSummary;
  events: FreelancerCareerFairHubItem[];
}

export interface FreelancerBoothJobPreview {
  job_id: number;
  job_title: string;
  job_type: string;
  work_arrangement: string;
  job_location: string;
  job_department: string | null;
  experience_level: string | null;
  number_of_openings: number;
  salary_type: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_negotiable: boolean;
  currency: string;
}

export interface FreelancerLobbyBoothCard {
  booth_id: number;
  company_id: number;
  booth_title: string;
  booth_description: string | null;
  meeting_format: FreelancerBoothFormat;
  queue_mode: string;
  external_meeting_url: string | null;
  onsite_booth_location: string | null;
  booth_status: string;
  company: {
    company_id: number;
    company_name: string;
    company_logo: string | null;
    company_city: string | null;
    company_province: string | null;
    company_description: string | null;
    company_website: string | null;
  };
  activeJobs: FreelancerBoothJobPreview[];
  activeJobsCount: number;
}

export interface FreelancerCareerFairLobbyResponse {
  timeZone: string;
  event: {
    event_id: number;
    slug: string;
    title: string;
    description: string | null;
    access_scope: FreelancerCareerFairAccessScope;
    event_format: FreelancerCareerFairFormat;
    venue_address: string | null;
    meeting_url: string | null;
    external_registration_url: string | null;
    registration_opens_at: string;
    starts_at: string;
    ends_at: string;
    timezone: string;
    event_status: FreelancerCareerFairEventStatus;
    cancel_reason: string | null;
    max_booths: number | null;
    max_attendees: number | null;
  };
  host: FreelancerCareerFairHostInfo;
  rsvp: FreelancerRsvpRecord | null;
  confirmedBoothCount: number;
  registeredCount: number;
  spotsRemaining: number | null;
  canRegister: boolean;
  canCheckIn: boolean;
  canCancelRsvp: boolean;
  linksUnlocked: boolean;
  booths: FreelancerLobbyBoothCard[];
}
