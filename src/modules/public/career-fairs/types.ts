// src/modules/public/career-fairs/types.ts

export type PublicPlatformFairStatus = "PUBLISHED" | "REGISTRATION_OPEN" | "LIVE";

export type PublicPlatformFairFormat = "ONLINE" | "ONSITE" | "HYBRID";

export interface PublicPlatformFairCard {
  eventId: number;
  slug: string;
  title: string;
  summary: string | null;
  eventFormat: PublicPlatformFairFormat;
  venueAddress: string | null;
  registrationOpensAt: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  eventStatus: PublicPlatformFairStatus;
  maxBooths: number | null;
  maxAttendees: number | null;
  confirmedBoothCount: number;
  registeredCount: number;
  spotsRemaining: number | null;
}
