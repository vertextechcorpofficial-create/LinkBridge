import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { Applicant } from "../applicants/types";
import { advancedFromQuery, applicantFilterFromQuery, hiringViewQuery, matchesAdvancedFilters, matchesStageFilter } from "../applicants/utils/applicantFilters";
import { applicationPeriods, manilaDay, periodLink } from "../dashboard/applicationPeriods";
import { assignmentChange, assignmentStore } from "../interviews/services/assignmentStore";
import { newMatchCount } from "../talent-search/utils/newMatches";
import { isUpcomingInterview, needsFeedback } from "../interviews/components/interviewUtils";
import type { JobPipelineVersion } from "../pipeline/types";

test("dashboard status links and pipeline stages select different application sets", () => {
  const rows = [
    { application_status: "APPLIED", stage_type: "APPLIED" },
    { application_status: "UNDER_REVIEW", stage_type: "APPLIED" },
    { application_status: "SHORTLISTED", stage_type: "SCREENING" },
    { application_status: "HIRED", stage_type: "HIRED" },
  ] as Applicant[];
  const list = (query: string) => {
    const filter = applicantFilterFromQuery(new URLSearchParams(query));
    return rows.filter((row) => matchesStageFilter(row, filter));
  };
  assert.deepEqual(list("status=ALL"), rows);
  assert.deepEqual(list("status=APPLIED"), [rows[0]]);
  assert.deepEqual(list("stage=APPLIED"), rows.slice(0, 2));
  assert.deepEqual(list("status=SHORTLISTED"), [rows[2]]);
  assert.deepEqual(list("stage=OFFER"), []);
  assert.deepEqual(list(""), rows.slice(0, 3));
  assert.deepEqual(list("status=unknown"), list(""));
});

test("job-specific links only restore stages in the current pipeline", () => {
  const pipeline = { stages: [{ id: 42 }] } as JobPipelineVersion;
  const filter = (stage: string) =>
    applicantFilterFromQuery(new URLSearchParams({ stage }), pipeline);
  assert.equal(filter("STAGE_42"), "STAGE_42");
  assert.equal(filter("STAGE_43"), "ACTIVE_PIPELINE");
  assert.equal(filter("APPLIED"), "ACTIVE_PIPELINE");
});

test("upcoming and feedback lists exclude ongoing, cancelled and invalid interviews", () => {
  const session = (minutes: number, interview_status = "SCHEDULED") => ({
    interview_status,
    scheduled_at: new Date(Date.now() + minutes * 60_000).toISOString(),
    duration_minutes: 45,
  });
  const future = session(10, "CONFIRMED");
  const past = session(-50, "RESCHEDULED");
  const rows = [
    future, past, session(-40), session(20, "CANCELLED"), session(-90, "COMPLETED"),
    { ...past, scheduled_at: "invalid" },
  ];
  assert.deepEqual(rows.filter(isUpcomingInterview), [future]);
  assert.deepEqual(rows.filter(needsFeedback), [past]);
  assert.equal(needsFeedback({ ...past, duration_minutes: null }), false);
  const done = { attendance_status: "ATTENDED" };
  assert.equal(needsFeedback({ ...past, applications: [] }), false);
  assert.equal(needsFeedback({ ...past, applications: [done] }), false);
  assert.equal(needsFeedback({ ...past, applications: [done, { attendance_status: "PENDING" }] }), true);
});

test("period links match the chart across Manila midnight and the year boundary", () => {
  assert.equal(manilaDay("2025-12-31T16:00:00Z"), "2026-01-01");
  assert.equal(manilaDay("2025-12-31 23:59:59"), "2025-12-31");
  const now = new Date("2026-01-01T04:00:00Z");
  const rows = [
    "2025-12-02 23:59:59", "2025-12-03 00:00:00", "2025-12-04 23:59:59",
    "2025-12-31T15:59:59Z", "2025-12-31T16:00:00Z", "2026-01-02", "invalid",
  ].map((applied_at) => ({ applied_at, application_status: "SHORTLISTED" })) as Applicant[];
  const chart = applicationPeriods(rows, [], now);
  assert.equal(chart["30d"][0].from, "2025-12-03");
  assert.equal(chart["30d"].reduce((sum, point) => sum + point.applications, 0), 4);
  assert.equal(chart["6m"].at(-1)?.shortlisted, 1);
  for (const point of Object.values(chart).flat()) {
    const params = new URL(periodLink(point), "https://example.org").searchParams;
    const filters = advancedFromQuery(params);
    assert.equal(rows.filter((app) => matchesAdvancedFilters(app, filters, now.getTime())).length, point.applications);
  }
});

test("hiring views keep selected filters and exclude candidate identifiers", () => {
  const input = new URLSearchParams("job_id=5&stage=STAGE_42&experience=lt2,gte8&profile=complete&within=7d&search=private&application_id=99");
  const params = new URLSearchParams(hiringViewQuery(input));
  assert.deepEqual([...params.keys()], ["job_id", "stage", "experience", "profile", "within"]);
  const filters = advancedFromQuery(params);
  assert.deepEqual(filters.experience, ["lt2", "gte8"]);
  assert.equal(filters.appliedWithin, "7d");
  assert.equal(advancedFromQuery(new URLSearchParams("from=2026-02-30")).from, undefined);
});

test("new matches count distinct arrivals even if the total stays the same", () => {
  assert.equal(newMatchCount(["a", "b"], ["b", "c"]), 1);
  assert.equal(newMatchCount(["a", "b"], ["a"]), 0);
  assert.equal(newMatchCount([], ["z", "z"]), 1);
});

test("feedback assignments persist, stay company-specific and can be reassigned and cleared", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "linkbridge-feedback-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const first = assignmentStore(1, root);
  const value = { evaluationId: 10, reviewerId: 3, due: "2026-12-20" };
  assert.equal(assignmentChange.safeParse({ ...value, due: "2026-02-30" }).success, false);
  await first.save(assignmentChange.parse(value));
  assert.deepEqual(await assignmentStore(1, root).read(10), value);
  assert.equal(await assignmentStore(2, root).read(10), null);
  await first.save({ ...value, reviewerId: 5 });
  assert.equal((await first.read(10))?.reviewerId, 5);
  await first.save({ evaluationId: 10, remove: true });
  assert.equal(await first.read(10), null);
});
