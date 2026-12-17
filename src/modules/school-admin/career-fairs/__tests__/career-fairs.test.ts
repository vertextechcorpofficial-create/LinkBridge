// src/modules/school-admin/career-fairs/__tests__/career-fairs.test.ts
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { createJiti } from "jiti";

const jiti = createJiti(path.resolve("test.js"), {
  alias: { "@": path.resolve("src") },
});

const helpers: typeof import("@/modules/school-admin/career-fairs/services/career-fairs.helpers") =
  jiti("@/modules/school-admin/career-fairs/services/career-fairs.helpers.ts");
const schemas: typeof import("@/modules/school-admin/career-fairs/types/career-fairs.schema") =
  jiti("@/modules/school-admin/career-fairs/types/career-fairs.schema.ts");

const {
  assertRsvpIdentityInvariant,
  assertSchoolHostInvariant,
  buildEventTurnoutSummary,
  evaluateEmployerEligibilityGate,
  evaluateSchoolEventGate,
  filterEligibleCohortStudents,
  generateCareerFairSlug,
  resolvePrimaryCompanyContactUserId,
  validateEventScheduleMutation,
  validateEventStatusTransition,
  validateHostBoothTransition,
} = helpers;

const { CreateCareerFairEventSchema, TransitionCareerFairStatusSchema } = schemas;

test("school gate requires both VERIFIED verification_status and active status", () => {
  assert.equal(
    evaluateSchoolEventGate({
      school_id: 10,
      school_name: "Vertex University",
      verification_status: "VERIFIED",
      is_active: 1,
    }).canManageEvents,
    true
  );

  assert.equal(
    evaluateSchoolEventGate({
      school_id: 10,
      school_name: "Draft College",
      verification_status: "PENDING_VERIFICATION",
      is_active: 1,
    }).canManageEvents,
    false
  );

  assert.equal(
    evaluateSchoolEventGate({
      school_id: 10,
      school_name: "Inactive University",
      verification_status: "VERIFIED",
      is_active: 0,
    }).canManageEvents,
    false
  );
});

test("employer gate strictly checks VERIFIED, is_active = 1, and >= 1 active job", () => {
  assert.equal(
    evaluateEmployerEligibilityGate({
      verification_status: "VERIFIED",
      is_active: 1,
      active_jobs_count: 2,
    }).eligible,
    true
  );

  // Suspended company must fail even if it previously had verified_at
  assert.equal(
    evaluateEmployerEligibilityGate({
      verification_status: "SUSPENDED",
      is_active: 1,
      active_jobs_count: 3,
    }).eligible,
    false
  );

  // Verified company with 0 active jobs must fail
  assert.equal(
    evaluateEmployerEligibilityGate({
      verification_status: "VERIFIED",
      is_active: 1,
      active_jobs_count: 0,
    }).eligible,
    false
  );
});

test("event lifecycle state machine enforces ordered transitions and cancel_reason", () => {
  assert.equal(validateEventStatusTransition("DRAFT", "PUBLISHED").ok, true);
  assert.equal(validateEventStatusTransition("PUBLISHED", "REGISTRATION_OPEN").ok, true);
  assert.equal(validateEventStatusTransition("REGISTRATION_OPEN", "LIVE").ok, true);
  assert.equal(validateEventStatusTransition("LIVE", "COMPLETED").ok, true);

  // Illegal jump
  assert.equal(validateEventStatusTransition("DRAFT", "LIVE").ok, false);
  // Terminal lock
  assert.equal(validateEventStatusTransition("COMPLETED", "LIVE").ok, false);
  assert.equal(validateEventStatusTransition("CANCELLED", "DRAFT").ok, false);

  // Cancel requires reason
  assert.equal(validateEventStatusTransition("PUBLISHED", "CANCELLED", "").ok, false);
  assert.equal(
    validateEventStatusTransition("PUBLISHED", "CANCELLED", "Rescheduled due to typhoon").ok,
    true
  );
});

test("Asia/Manila schedule chronology and LIVE immutability rules hold", () => {
  const valid = CreateCareerFairEventSchema.safeParse({
    title: "2027 Campus Tech Career Fair",
    access_scope: "INSTITUTION_EXCLUSIVE",
    include_alumni: true,
    registration_opens_at: "2027-02-01T08:00:00+08:00",
    starts_at: "2027-02-10T09:00:00+08:00",
    ends_at: "2027-02-10T17:00:00+08:00",
    max_booths: 25,
  });
  assert.equal(valid.success, true);

  // Registration opens after start -> rejected
  const invalidReg = CreateCareerFairEventSchema.safeParse({
    title: "Bad Dates Fair",
    registration_opens_at: "2027-02-11T08:00:00+08:00",
    starts_at: "2027-02-10T09:00:00+08:00",
    ends_at: "2027-02-10T17:00:00+08:00",
  });
  assert.equal(invalidReg.success, false);

  // Shortening end time while LIVE -> rejected
  const liveShorten = validateEventScheduleMutation({
    currentStatus: "LIVE",
    existingStartsAt: "2027-02-10 09:00:00",
    existingEndsAt: "2027-02-10 17:00:00",
    registrationOpensAt: "2027-02-01 08:00:00",
    startsAt: "2027-02-10 09:00:00",
    endsAt: "2027-02-10 15:00:00",
  });
  assert.equal(liveShorten.ok, false);

  // Extending end time while LIVE -> permitted
  const liveExtend = validateEventScheduleMutation({
    currentStatus: "LIVE",
    existingStartsAt: "2027-02-10 09:00:00",
    existingEndsAt: "2027-02-10 17:00:00",
    registrationOpensAt: "2027-02-01 08:00:00",
    startsAt: "2027-02-10 09:00:00",
    endsAt: "2027-02-10 18:00:00",
  });
  assert.equal(liveExtend.ok, true);
});

test("booth approval enforces max_booths capacity with 409 Conflict", () => {
  const blocked = validateHostBoothTransition("APPLIED", "APPROVED", {
    approvedOrActiveCount: 5,
    maxBooths: 5,
  });
  assert.equal(blocked.ok, false);
  if (!blocked.ok) assert.equal(blocked.status, 409);

  const ok = validateHostBoothTransition("INVITED", "APPROVED", {
    approvedOrActiveCount: 4,
    maxBooths: 5,
  });
  assert.equal(ok.ok, true);
});

test("cohort filter selects strictly registered students and counts skipped unregistered", () => {
  const roster = [
    {
      student_id: 1,
      first_name: "Juan",
      last_name: "Dela Cruz",
      email: "juan@edu.ph",
      school_course_id: { school_course_id: 101, course_name: "BSCS" },
      school_year: "4th Year",
      is_alumni: 0,
      invitation_status: "Registered",
      registered_user_id: 501,
    },
    {
      student_id: 2,
      first_name: "Maria",
      last_name: "Clara",
      email: "maria@edu.ph",
      school_course_id: 101,
      school_year: "4th Year",
      is_alumni: 0,
      invitation_status: "Invited",
      registered_user_id: null,
    },
    {
      student_id: 3,
      first_name: "Jose",
      last_name: "Rizal",
      email: "jose@edu.ph",
      school_course_id: 101,
      school_year: "2025",
      is_alumni: 1,
      invitation_status: "Registered",
      registered_user_id: 503,
    },
  ];

  const withoutAlumni = filterEligibleCohortStudents(roster, {
    courseIds: [101],
    includeAlumni: false,
  });
  assert.equal(withoutAlumni.eligibleRegistered.length, 1);
  assert.equal(withoutAlumni.eligibleRegistered[0].student_id, 1);
  assert.equal(withoutAlumni.skippedUnregisteredCount, 1);
});

test("service invariants, contact resolution, turnout math, and slug builder behave deterministically", () => {
  assert.throws(() => assertSchoolHostInvariant("SCHOOL", null));
  assert.doesNotThrow(() => assertSchoolHostInvariant("SCHOOL", 42));
  assert.throws(() => assertRsvpIdentityInvariant(null, null));
  assert.doesNotThrow(() => assertRsvpIdentityInvariant(1, 501));

  const contactId = resolvePrimaryCompanyContactUserId(
    [
      { user_id: 11, company_user_role: "OWNER", is_primary_contact: 0, status: "ACTIVE" },
      { user_id: 22, company_user_role: "RECRUITER", is_primary_contact: 1, status: "ACTIVE" },
    ],
    99
  );
  assert.equal(contactId, 22);

  const turnout = buildEventTurnoutSummary(
    [{ booth_status: "INVITED" }, { booth_status: "APPROVED" }, { booth_status: "ACTIVE" }],
    [{ rsvp_status: "INVITED" }, { rsvp_status: "REGISTERED" }, { rsvp_status: "ATTENDED" }]
  );
  assert.equal(turnout.approvedBooths, 1);
  assert.equal(turnout.activeBooths, 1);
  assert.equal(turnout.registeredStudents, 1);
  assert.equal(turnout.attendedStudents, 1);

  const slug = generateCareerFairSlug("Annual Engineering & IT Fair 2027!", 15, "abc");
  assert.equal(slug, "s15-annual-engineering-it-fair-2027-abc");

  assert.equal(
    TransitionCareerFairStatusSchema.safeParse({
      action: "transition_status",
      target_status: "CANCELLED",
      cancel_reason: "",
    }).success,
    false
  );
});
