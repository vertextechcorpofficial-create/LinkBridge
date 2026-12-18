// src/modules/vos-admin/career-fairs/services/admin-career-fairs.helpers.ts
import { parseManilaTimestampMs } from "@/lib/datetime";
import type {
  AdminCareerFairBoothStatus,
  AdminCareerFairEvent,
  AdminCareerFairEventFormat,
  AdminCareerFairEventStatus,
  AdminEventTurnoutSummary,
} from "../types/admin-career-fairs.types";

const ALLOWED_EVENT_TRANSITIONS: Record<
  AdminCareerFairEventStatus,
  readonly AdminCareerFairEventStatus[]
> = {
  DRAFT: ["PUBLISHED", "CANCELLED"],
  PUBLISHED: ["REGISTRATION_OPEN", "CANCELLED"],
  REGISTRATION_OPEN: ["LIVE", "CANCELLED"],
  LIVE: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

const ALLOWED_BOOTH_TRANSITIONS: Record<
  AdminCareerFairBoothStatus,
  readonly AdminCareerFairBoothStatus[]
> = {
  INVITED: ["APPROVED", "WITHDRAWN"],
  APPLIED: ["APPROVED", "WITHDRAWN"],
  APPROVED: ["WITHDRAWN"],
  ACTIVE: ["WITHDRAWN"],
  WITHDRAWN: [],
};

export function getAllowedNextEventStatuses(
  currentStatus: AdminCareerFairEventStatus,
  hostType: "SCHOOL" | "PLATFORM"
): AdminCareerFairEventStatus[] {
  const allowed = ALLOWED_EVENT_TRANSITIONS[currentStatus] ?? [];
  // For School-hosted fairs, Admin only performs compliance cancellation rather than advancing school drafts.
  if (hostType === "SCHOOL") {
    return allowed.includes("CANCELLED") ? ["CANCELLED"] : [];
  }
  return [...allowed];
}

export function validateEventStatusTransition(
  currentStatus: AdminCareerFairEventStatus,
  targetStatus: AdminCareerFairEventStatus,
  cancelReason?: string | null
): { ok: true } | { ok: false; error: string } {
  if (currentStatus === targetStatus) {
    return { ok: false, error: `Event is already in ${currentStatus} status.` };
  }
  const allowed = ALLOWED_EVENT_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(targetStatus)) {
    return {
      ok: false,
      error: `Cannot transition event from ${currentStatus} to ${targetStatus}.`,
    };
  }
  if (targetStatus === "CANCELLED" && (!cancelReason || cancelReason.trim().length < 5)) {
    return {
      ok: false,
      error: "A cancellation reason (at least 5 characters) is required.",
    };
  }
  return { ok: true };
}

export function validateHostBoothTransition(
  currentStatus: AdminCareerFairBoothStatus,
  targetStatus: "APPROVED" | "WITHDRAWN",
  options?: { approvedOrActiveCount?: number; maxBooths?: number | null }
): { ok: true } | { ok: false; status: number; error: string } {
  const allowed = ALLOWED_BOOTH_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(targetStatus)) {
    return {
      ok: false,
      status: 400,
      error: `Cannot move booth from ${currentStatus} to ${targetStatus}.`,
    };
  }
  if (
    targetStatus === "APPROVED" &&
    typeof options?.maxBooths === "number" &&
    options.maxBooths > 0 &&
    (options.approvedOrActiveCount ?? 0) >= options.maxBooths
  ) {
    return {
      ok: false,
      status: 409,
      error: `Booth capacity reached (${options.maxBooths} max booths).`,
    };
  }
  return { ok: true };
}

export function validateEventScheduleMutation(params: {
  currentStatus?: AdminCareerFairEventStatus;
  existingStartsAt?: string;
  existingEndsAt?: string;
  registrationOpensAt: string;
  startsAt: string;
  endsAt: string;
}): { ok: true } | { ok: false; error: string } {
  if (params.currentStatus === "COMPLETED" || params.currentStatus === "CANCELLED") {
    return {
      ok: false,
      error: `Cannot edit schedule of a ${params.currentStatus.toLowerCase()} event.`,
    };
  }
  const regMs = parseManilaTimestampMs(params.registrationOpensAt);
  const startMs = parseManilaTimestampMs(params.startsAt);
  const endMs = parseManilaTimestampMs(params.endsAt);

  if (regMs === null || startMs === null || endMs === null) {
    return { ok: false, error: "Invalid schedule timestamps." };
  }
  if (regMs > startMs) {
    return {
      ok: false,
      error: "Registration open time must be on or before the event start time.",
    };
  }
  if (startMs >= endMs) {
    return {
      ok: false,
      error: "Event end time must be strictly after the event start time.",
    };
  }
  if (params.currentStatus === "LIVE") {
    const prevStartMs = parseManilaTimestampMs(params.existingStartsAt);
    const prevEndMs = parseManilaTimestampMs(params.existingEndsAt);
    if (prevStartMs !== null && startMs !== prevStartMs) {
      return { ok: false, error: "Cannot change event start time while the event is LIVE." };
    }
    if (prevEndMs !== null && endMs < prevEndMs) {
      return { ok: false, error: "Cannot shorten event end time while the event is LIVE." };
    }
  }
  return { ok: true };
}

export function evaluateEmployerEligibilityGate(company: {
  verification_status?: string | null;
  is_active?: number | boolean | null;
  active_jobs_count: number;
}): { eligible: boolean; reason: string | null } {
  const status = String(company.verification_status ?? "").toUpperCase();
  const isActive = company.is_active === 1 || company.is_active === true;

  if (status !== "VERIFIED") {
    return {
      eligible: false,
      reason: "Only VERIFIED companies can participate in career fairs.",
    };
  }
  if (!isActive) {
    return { eligible: false, reason: "This company account is currently inactive." };
  }
  if (company.active_jobs_count < 1) {
    return {
      eligible: false,
      reason: "Company must have at least one ACTIVE job posting to host a booth.",
    };
  }
  return { eligible: true, reason: null };
}

export function generatePlatformFairSlug(title: string, uniqueSuffix?: string): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 110);

  const cleanBase = base || "platform-career-fair";
  const suffix = uniqueSuffix
    ? uniqueSuffix.toLowerCase().replace(/[^a-z0-9]+/gu, "")
    : Date.now().toString(36);
  return `p-${cleanBase}-${suffix}`.slice(0, 175);
}

export function normalizeAdminCareerFairEvent(
  row: Record<string, unknown>
): AdminCareerFairEvent {
  const fmt = String(row.event_format ?? "ONLINE").toUpperCase();
  const eventFormat: AdminCareerFairEventFormat =
    fmt === "ONSITE" || fmt === "HYBRID" ? fmt : "ONLINE";

  return {
    event_id: Number(row.event_id),
    host_type: row.host_type === "PLATFORM" ? "PLATFORM" : "SCHOOL",
    host_school_id:
      row.host_school_id !== null && row.host_school_id !== undefined
        ? Number(row.host_school_id)
        : null,
    title: String(row.title ?? ""),
    slug: String(row.slug ?? ""),
    description: typeof row.description === "string" ? row.description : null,
    banner_file_id:
      typeof row.banner_file_id === "string" && row.banner_file_id.trim()
        ? row.banner_file_id.trim()
        : null,
    access_scope: row.access_scope === "PUBLIC" ? "PUBLIC" : "INSTITUTION_EXCLUSIVE",
    event_format: eventFormat,
    venue_address:
      typeof row.venue_address === "string" && row.venue_address.trim()
        ? row.venue_address.trim()
        : null,
    meeting_url:
      typeof row.meeting_url === "string" && row.meeting_url.trim()
        ? row.meeting_url.trim()
        : null,
    external_registration_url:
      typeof row.external_registration_url === "string" &&
      row.external_registration_url.trim()
        ? row.external_registration_url.trim()
        : null,
    registration_opens_at: String(row.registration_opens_at ?? ""),
    starts_at: String(row.starts_at ?? ""),
    ends_at: String(row.ends_at ?? ""),
    timezone: String(row.timezone || "Asia/Manila"),
    max_booths:
      row.max_booths !== null && row.max_booths !== undefined && Number(row.max_booths) > 0
        ? Number(row.max_booths)
        : null,
    max_attendees:
      row.max_attendees !== null && row.max_attendees !== undefined && Number(row.max_attendees) > 0
        ? Number(row.max_attendees)
        : null,
    event_status: (row.event_status as AdminCareerFairEventStatus) || "DRAFT",
    cancel_reason:
      typeof row.cancel_reason === "string" && row.cancel_reason.trim()
        ? row.cancel_reason.trim()
        : null,
    created_by_user_id: Number(row.created_by_user_id),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

export function buildAdminEventTurnoutSummary(
  booths: ReadonlyArray<{ booth_status?: string | null }>,
  rsvps: ReadonlyArray<{ rsvp_status?: string | null }>
): AdminEventTurnoutSummary {
  let invitedBooths = 0;
  let appliedBooths = 0;
  let approvedBooths = 0;
  let activeBooths = 0;
  let withdrawnBooths = 0;

  for (const b of booths) {
    const st = String(b.booth_status ?? "").toUpperCase();
    if (st === "INVITED") invitedBooths++;
    else if (st === "APPLIED") appliedBooths++;
    else if (st === "APPROVED") approvedBooths++;
    else if (st === "ACTIVE") activeBooths++;
    else if (st === "WITHDRAWN") withdrawnBooths++;
  }

  let invitedStudents = 0;
  let registeredStudents = 0;
  let attendedStudents = 0;
  let cancelledStudents = 0;

  for (const r of rsvps) {
    const st = String(r.rsvp_status ?? "").toUpperCase();
    if (st === "INVITED") invitedStudents++;
    else if (st === "REGISTERED") registeredStudents++;
    else if (st === "ATTENDED") attendedStudents++;
    else if (st === "CANCELLED") cancelledStudents++;
  }

  return {
    totalBoothRecords: booths.length,
    invitedBooths,
    appliedBooths,
    approvedBooths,
    activeBooths,
    withdrawnBooths,
    totalStudentRecords: rsvps.length,
    invitedStudents,
    registeredStudents,
    attendedStudents,
    cancelledStudents,
  };
}

export function resolvePrimaryCompanyContactUserId(
  companyUsers: ReadonlyArray<{
    user_id?: unknown;
    company_user_role?: string | null;
    is_primary_contact?: number | boolean | null;
    status?: string | null;
  }>,
  createdByUserId?: number | null
): number | null {
  const activeUsers = companyUsers
    .filter((cu) => String(cu.status ?? "ACTIVE").toUpperCase() === "ACTIVE")
    .map((cu) => {
      const rawUid =
        typeof cu.user_id === "object" && cu.user_id !== null
          ? (cu.user_id as Record<string, unknown>).user_id
          : cu.user_id;
      const uid = Number(rawUid);
      return {
        userId: Number.isSafeInteger(uid) && uid > 0 ? uid : null,
        isPrimary: cu.is_primary_contact === 1 || cu.is_primary_contact === true,
        isOwner: String(cu.company_user_role ?? "").toUpperCase() === "OWNER",
      };
    })
    .filter((u): u is { userId: number; isPrimary: boolean; isOwner: boolean } => u.userId !== null);

  return (
    activeUsers.find((u) => u.isPrimary)?.userId ??
    activeUsers.find((u) => u.isOwner)?.userId ??
    activeUsers[0]?.userId ??
    (typeof createdByUserId === "number" && Number.isSafeInteger(createdByUserId) && createdByUserId > 0
      ? createdByUserId
      : null)
  );
}
