// src/modules/school-admin/career-fairs/services/career-fairs.helpers.ts
import { parseManilaTimestampMs } from "@/lib/datetime";
import type {
  CareerFairBoothStatus,
  CareerFairEvent,
  CareerFairEventFormat,
  CareerFairEventStatus,
  CareerFairRsvpStatus,
  EventTurnoutSummary,
  SchoolGateStatus,
} from "../types/career-fairs.types";

const ALLOWED_EVENT_TRANSITIONS: Record<
  CareerFairEventStatus,
  readonly CareerFairEventStatus[]
> = {
  DRAFT: ["PUBLISHED", "CANCELLED"],
  PUBLISHED: ["REGISTRATION_OPEN", "CANCELLED"],
  REGISTRATION_OPEN: ["LIVE", "CANCELLED"],
  LIVE: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

const ALLOWED_BOOTH_HOST_TRANSITIONS: Record<
  CareerFairBoothStatus,
  readonly CareerFairBoothStatus[]
> = {
  INVITED: ["APPROVED", "WITHDRAWN"],
  APPLIED: ["APPROVED", "WITHDRAWN"],
  APPROVED: ["WITHDRAWN"],
  ACTIVE: ["WITHDRAWN"],
  WITHDRAWN: [],
};

/**
 * Evaluates whether a school meets the verification & active status gate
 * required to draft or publish Career Fair events.
 * @param school Raw or typed `vs_school` record.
 * @returns Structured gate verdict with reason if locked.
 */
export function evaluateSchoolEventGate(school: {
  school_id: number;
  school_name: string;
  verification_status?: string | null;
  is_active?: number | boolean | null;
}): SchoolGateStatus {
  const verificationStatus = String(school.verification_status ?? "DRAFT").toUpperCase();
  const isActive = school.is_active === 1 || school.is_active === true;
  const isVerified = verificationStatus === "VERIFIED";

  if (!isActive) {
    return {
      schoolId: Number(school.school_id),
      schoolName: school.school_name,
      verificationStatus,
      isActive: false,
      canManageEvents: false,
      gateReason:
        "Your institution account is currently inactive. Only active, verified partner schools can create or publish career fair events.",
    };
  }

  if (!isVerified) {
    return {
      schoolId: Number(school.school_id),
      schoolName: school.school_name,
      verificationStatus,
      isActive: true,
      canManageEvents: false,
      gateReason:
        "Your institution must be verified by LinkBridge administrators before drafting or publishing career fair events.",
    };
  }

  return {
    schoolId: Number(school.school_id),
    schoolName: school.school_name,
    verificationStatus,
    isActive: true,
    canManageEvents: true,
    gateReason: null,
  };
}

/**
 * Evaluates whether a company satisfies the Employer Gate:
 * 1) `verification_status === 'VERIFIED'`
 * 2) `is_active === 1` (or `true`)
 * 3) At least 1 `ACTIVE` job posting.
 */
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
      reason: "Only VERIFIED companies can be invited or approved to host an event booth.",
    };
  }
  if (!isActive) {
    return {
      eligible: false,
      reason: "This company account is currently inactive.",
    };
  }
  if (company.active_jobs_count < 1) {
    return {
      eligible: false,
      reason: "Company must have at least one ACTIVE job posting to participate in a career fair.",
    };
  }
  return { eligible: true, reason: null };
}

/**
 * Returns the allowed outgoing lifecycle statuses for an event.
 */
export function getAllowedNextEventStatuses(
  currentStatus: CareerFairEventStatus
): CareerFairEventStatus[] {
  return [...(ALLOWED_EVENT_TRANSITIONS[currentStatus] ?? [])];
}

/**
 * Validates an event lifecycle transition and requires `cancel_reason` on `CANCELLED`.
 */
export function validateEventStatusTransition(
  currentStatus: CareerFairEventStatus,
  targetStatus: CareerFairEventStatus,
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
      error: "A cancellation reason (at least 5 characters) is required to cancel an event.",
    };
  }

  return { ok: true };
}

/**
 * Validates whether the School Admin can move a booth to `targetStatus`.
 */
export function validateHostBoothTransition(
  currentBoothStatus: CareerFairBoothStatus,
  targetBoothStatus: "APPROVED" | "WITHDRAWN",
  options?: {
    approvedOrActiveCount?: number;
    maxBooths?: number | null;
  }
): { ok: true } | { ok: false; status: number; error: string } {
  const allowed = ALLOWED_BOOTH_HOST_TRANSITIONS[currentBoothStatus] ?? [];
  if (!allowed.includes(targetBoothStatus)) {
    return {
      ok: false,
      status: 400,
      error: `Cannot move booth from ${currentBoothStatus} to ${targetBoothStatus}.`,
    };
  }

  if (
    targetBoothStatus === "APPROVED" &&
    typeof options?.maxBooths === "number" &&
    options.maxBooths > 0 &&
    (options.approvedOrActiveCount ?? 0) >= options.maxBooths
  ) {
    return {
      ok: false,
      status: 409,
      error: `Booth capacity reached (${options.maxBooths} max booths). Increase the event's max booths limit first.`,
    };
  }

  return { ok: true };
}

/**
 * Validates Asia/Manila schedule chronology (`registration_opens_at <= starts_at < ends_at`)
 * and enforces live-event schedule immutability rules.
 */
export function validateEventScheduleMutation(params: {
  currentStatus?: CareerFairEventStatus;
  existingStartsAt?: string;
  existingEndsAt?: string;
  registrationOpensAt: string;
  startsAt: string;
  endsAt: string;
}): { ok: true } | { ok: false; error: string } {
  if (
    params.currentStatus === "COMPLETED" ||
    params.currentStatus === "CANCELLED"
  ) {
    return {
      ok: false,
      error: `Cannot edit schedule of a ${params.currentStatus.toLowerCase()} event.`,
    };
  }

  const regMs = parseManilaTimestampMs(params.registrationOpensAt);
  const startMs = parseManilaTimestampMs(params.startsAt);
  const endMs = parseManilaTimestampMs(params.endsAt);

  if (regMs === null || startMs === null || endMs === null) {
    return { ok: false, error: "Invalid Asia/Manila schedule timestamps." };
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
      return {
        ok: false,
        error: "Cannot change event start time while the event is LIVE.",
      };
    }
    if (prevEndMs !== null && endMs < prevEndMs) {
      return {
        ok: false,
        error: "Cannot shorten event end time while the event is LIVE.",
      };
    }
  }

  return { ok: true };
}

/**
 * Generates a deterministic URL-safe slug for a career fair event.
 */
export function generateCareerFairSlug(
  title: string,
  schoolId: number,
  uniqueSuffix?: string | number
): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, 110);

  const cleanBase = base || "career-fair";
  const suffix =
    uniqueSuffix !== undefined
      ? String(uniqueSuffix).toLowerCase().replace(/[^a-z0-9]+/gu, "")
      : Date.now().toString(36);

  return `s${schoolId}-${cleanBase}-${suffix}`.slice(0, 175);
}

/**
 * Enforces the service-layer invariants that MySQL error 3823 forbids placing in DB CHECK constraints:
 * 1) `host_type === 'SCHOOL'` requires a positive integer `host_school_id`.
 * 2) An RSVP row requires at least `student_id` or `user_id`.
 */
export function assertSchoolHostInvariant(
  hostType: "SCHOOL" | "PLATFORM",
  hostSchoolId: number | null | undefined
): void {
  if (
    hostType === "SCHOOL" &&
    (typeof hostSchoolId !== "number" ||
      !Number.isSafeInteger(hostSchoolId) ||
      hostSchoolId <= 0)
  ) {
    throw new Error("VALIDATION_FAILED: A school-hosted career fair requires a valid host_school_id.");
  }
}

export function assertRsvpIdentityInvariant(
  studentId: number | null | undefined,
  userId: number | null | undefined
): void {
  const hasStudent =
    typeof studentId === "number" && Number.isSafeInteger(studentId) && studentId > 0;
  const hasUser =
    typeof userId === "number" && Number.isSafeInteger(userId) && userId > 0;

  if (!hasStudent && !hasUser) {
    throw new Error("VALIDATION_FAILED: An RSVP record requires either student_id or user_id.");
  }
}

/**
 * Safely parses JSON arrays returned from MySQL/Directus JSON columns (either already parsed array or JSON string).
 */
export function parseJsonArray<T>(
  raw: unknown,
  itemMapper: (val: unknown) => T | null
): T[] | null {
  if (raw === null || raw === undefined || raw === "") return null;

  let arr: unknown[] | null = null;
  if (Array.isArray(raw)) {
    arr = raw;
  } else if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed;
    } catch {
      return null;
    }
  }

  if (!arr) return null;
  const mapped = arr
    .map(itemMapper)
    .filter((item): item is T => item !== null);

  return mapped.length > 0 ? mapped : null;
}

/**
 * Normalizes a raw `vs_career_fair_event` Directus record into a typed `CareerFairEvent`.
 */
export function normalizeCareerFairEventRecord(
  row: Record<string, unknown>
): CareerFairEvent {
  return {
    event_id: Number(row.event_id),
    host_type: row.host_type === "PLATFORM" ? "PLATFORM" : "SCHOOL",
    host_school_id:
      row.host_school_id !== null && row.host_school_id !== undefined
        ? Number(row.host_school_id)
        : null,
    title: String(row.title ?? ""),
    slug: String(row.slug ?? ""),
    description:
      typeof row.description === "string" ? row.description : null,
    banner_file_id:
      typeof row.banner_file_id === "string" && row.banner_file_id.trim()
        ? row.banner_file_id.trim()
        : null,
    access_scope:
      row.access_scope === "PUBLIC" ? "PUBLIC" : "INSTITUTION_EXCLUSIVE",
    event_format: ((): CareerFairEventFormat => {
      const fmt = String(row.event_format ?? "ONLINE").toUpperCase();
      if (fmt === "ONSITE" || fmt === "HYBRID") return fmt;
      return "ONLINE";
    })(),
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
    target_course_ids: parseJsonArray<number>(row.target_course_ids, (v) => {
      const n = Number(v);
      return Number.isSafeInteger(n) && n > 0 ? n : null;
    }),
    target_school_years: parseJsonArray<string>(row.target_school_years, (v) => {
      const s = typeof v === "string" ? v.trim() : String(v ?? "").trim();
      return s.length > 0 ? s : null;
    }),
    include_alumni: row.include_alumni === 1 || row.include_alumni === true || row.include_alumni === "1",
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
    event_status: (row.event_status as CareerFairEventStatus) || "DRAFT",
    cancel_reason:
      typeof row.cancel_reason === "string" && row.cancel_reason.trim()
        ? row.cancel_reason.trim()
        : null,
    created_by_user_id: Number(row.created_by_user_id),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

/**
 * Computes aggregated booth & student RSVP turnout counts for an event.
 */
export function buildEventTurnoutSummary(
  booths: ReadonlyArray<{ booth_status?: string | null }>,
  rsvps: ReadonlyArray<{ rsvp_status?: string | null }>
): EventTurnoutSummary {
  let invitedBooths = 0;
  let appliedBooths = 0;
  let approvedBooths = 0;
  let activeBooths = 0;
  let withdrawnBooths = 0;

  for (const b of booths) {
    const st = String(b.booth_status ?? "").toUpperCase() as CareerFairBoothStatus;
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
    const st = String(r.rsvp_status ?? "").toUpperCase() as CareerFairRsvpStatus;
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

/**
 * Filters a school's `vs_school_student` roster according to cohort rules:
 * - Strictly registered students only (`invitation_status === 'Registered'` AND `registered_user_id > 0`).
 * - Matches `course_ids`, `school_years`, and `include_alumni`.
 * Returns both matching registered students and the skipped unregistered count.
 */
export function filterEligibleCohortStudents(
  roster: ReadonlyArray<Record<string, unknown>>,
  filter: {
    courseIds?: number[] | null;
    schoolYears?: string[] | null;
    includeAlumni?: boolean;
  }
): {
  eligibleRegistered: Array<{
    student_id: number;
    registered_user_id: number;
    first_name: string;
    last_name: string;
    email: string;
    school_course_id: number | null;
    course_name: string | null;
    school_year: string | null;
    is_alumni: boolean;
  }>;
  skippedUnregisteredCount: number;
} {
  const courseSet =
    filter.courseIds && filter.courseIds.length > 0
      ? new Set(filter.courseIds.map(Number))
      : null;
  const yearSet =
    filter.schoolYears && filter.schoolYears.length > 0
      ? new Set(filter.schoolYears.map((y) => y.trim()))
      : null;
  const includeAlumni = filter.includeAlumni ?? true;

  const eligibleRegistered: Array<{
    student_id: number;
    registered_user_id: number;
    first_name: string;
    last_name: string;
    email: string;
    school_course_id: number | null;
    course_name: string | null;
    school_year: string | null;
    is_alumni: boolean;
  }> = [];
  let skippedUnregisteredCount = 0;

  for (const row of roster) {
    const isAlumni =
      row.is_alumni === 1 || row.is_alumni === true || row.is_alumni === "1";
    if (!includeAlumni && isAlumni) continue;

    let courseId: number | null = null;
    let courseName: string | null = null;
    if (row.school_course_id && typeof row.school_course_id === "object") {
      const cObj = row.school_course_id as Record<string, unknown>;
      const cid = Number(cObj.school_course_id);
      courseId = Number.isSafeInteger(cid) && cid > 0 ? cid : null;
      courseName = typeof cObj.course_name === "string" ? cObj.course_name : null;
    } else if (row.school_course_id !== null && row.school_course_id !== undefined) {
      const cid = Number(row.school_course_id);
      courseId = Number.isSafeInteger(cid) && cid > 0 ? cid : null;
    }

    if (courseSet && (courseId === null || !courseSet.has(courseId))) {
      continue;
    }

    const schoolYear =
      typeof row.school_year === "string" && row.school_year.trim()
        ? row.school_year.trim()
        : null;
    if (yearSet && (schoolYear === null || !yearSet.has(schoolYear))) {
      continue;
    }

    const invitationStatus = String(row.invitation_status ?? "");
    const regUserId = Number(row.registered_user_id);
    const isRegistered =
      invitationStatus === "Registered" &&
      Number.isSafeInteger(regUserId) &&
      regUserId > 0;

    if (!isRegistered) {
      skippedUnregisteredCount++;
      continue;
    }

    eligibleRegistered.push({
      student_id: Number(row.student_id),
      registered_user_id: regUserId,
      first_name: String(row.first_name ?? "").trim(),
      last_name: String(row.last_name ?? "").trim(),
      email: String(row.email ?? "").trim(),
      school_course_id: courseId,
      course_name: courseName,
      school_year: schoolYear,
      is_alumni: isAlumni,
    });
  }

  return { eligibleRegistered, skippedUnregisteredCount };
}

/**
 * Selects the best notification recipient user_id for a company:
 * 1) Active `vs_company_user` with `is_primary_contact = 1`
 * 2) Active `vs_company_user` with `company_user_role = 'OWNER'`
 * 3) Any active `vs_company_user`
 * 4) Fallback `vs_company.created_by_user_id`
 */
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

  const primary = activeUsers.find((u) => u.isPrimary);
  if (primary) return primary.userId;

  const owner = activeUsers.find((u) => u.isOwner);
  if (owner) return owner.userId;

  if (activeUsers.length > 0) return activeUsers[0].userId;

  if (
    typeof createdByUserId === "number" &&
    Number.isSafeInteger(createdByUserId) &&
    createdByUserId > 0
  ) {
    return createdByUserId;
  }

  return null;
}
