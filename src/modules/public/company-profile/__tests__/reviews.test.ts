import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { createJiti } from "jiti";
import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { averageRating, reportReasonOptions, resolveOverallRating, reviewerByline } from "../reviews";
import type { CompanyReview } from "../types";

test("workplace averages skip missing ratings, round to half stars and respect manual scores", () => {
  assert.equal(resolveOverallRating({}), 0);
  assert.equal(resolveOverallRating({ overall_rating: 0.5 }), 0.5);
  const details = { work_life_balance_rating: 4, compensation_rating: 5, management_rating: null };
  assert.equal(resolveOverallRating(details), 4.5);
  assert.equal(resolveOverallRating({ ...details, management_rating: 4, career_growth_rating: 4 }), 4.5);
  assert.equal(resolveOverallRating({ ...details, career_growth_rating: 3 }), 4);
  assert.equal(resolveOverallRating({ ...details, overall_rating: 2.5 }), 2.5);
  assert.equal(resolveOverallRating({ ...details, overall_rating: null }), 4.5);
  assert.equal(averageRating([3.5, 4, null, undefined]), 3.75);
});

test("review labels distinguish omitted employment and preserve all report reasons", () => {
  const review = { employment_status: null, is_anonymous: true, job_title: "Editor" };
  assert.equal(reviewerByline(review), "Anonymous reviewer");
  assert.equal(reviewerByline({ ...review, is_anonymous: false }), "Editor");
  assert.equal(reviewerByline({ ...review, employment_status: "FORMER_EMPLOYEE" }), "Anonymous reviewer • Former Employee");
  assert.equal(new Set(reportReasonOptions.map(option => option.value)).size, 10);
});

test("the same reviewer can submit multiple reviews without disclosing employment, pros or cons", async t => {
  const env = { ...process.env };
  const base = "https://directus.invalid";
  const secret = "isolated-company-review-test-signing-key";
  Object.assign(process.env, {
    NEXT_PUBLIC_API_BASE_URL: base, DIRECTUS_URL: base, DIRECTUS_STATIC_TOKEN: "test-only",
    JWT_SECRET: secret, NEXT_PUBLIC_AUTH_DISABLED: "false", AUTH_DEV_BYPASS: "false",
  });
  t.after(() => { process.env = env; });
  const submissions: CompanyReview[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
    const { origin, pathname } = new URL(url);
    assert.equal(origin, base);
    if (pathname === "/items/vs_user/21") return Response.json({ data: {
      user_id: 21, role_id: 1, status: "ACTIVE", otp_verified: true,
    } });
    if (pathname === "/items/vs_company") return Response.json({ data: [{ company_id: 42, company_code: "DEMO" }] });
    if (pathname === "/items/vs_job_posting") return Response.json({ meta: { filter_count: 0 } });
    assert.equal(pathname, "/items/vs_company_review");
    if (init?.method === "POST") {
      const row = { ...JSON.parse(String(init.body)), review_id: submissions.length + 1 };
      submissions.push(row);
      return Response.json({ data: row });
    }
    return Response.json({ data: submissions });
  });
  const load = createJiti(path.resolve("test.js"), { alias: { "@": path.resolve("src") } });
  const route: typeof import("@/app/api/public/companies/[companyCode]/reviews/route") =
    load("@/app/api/public/companies/[companyCode]/reviews/route.ts");
  const token = await new SignJWT({ sub: "21" }).setProtectedHeader({ alg: "HS256" })
    .setIssuedAt().sign(new TextEncoder().encode(secret));
  const url = "https://linkbridge.invalid/api/public/companies/DEMO/reviews";
  const context = { params: Promise.resolve({ companyCode: "DEMO" }) };
  const post = (extra: object) => route.POST(new NextRequest(url, {
    method: "POST", headers: { authorization: "Bearer " + token },
    body: JSON.stringify({ review_text: "Good experience", review_title: "Review", overall_rating: 4, ...extra }),
  }), context);
  const anonymous = await post({ is_anonymous: true });
  assert.equal(anonymous.status, 201);
  assert.equal((await anonymous.json()).reviewer_user_id, null);
  assert.equal((await post({ employment_status: null, pros: " ", cons: null,
    overall_rating: undefined, compensation_rating: 4, management_rating: 5 })).status, 201);
  assert.equal((await post({ employment_status: "CURRENT_EMPLOYEE", pros: " Growth ",
    overall_rating: 3.5, compensation_rating: 1 })).status, 201);
  for (const invalid of [
    { employment_status: "UNKNOWN" }, { overall_rating: 0 }, { review_text: " " },
    { overall_rating: null }, { overall_rating: 5.5 }, { overall_rating: 3.25 }, { management_rating: 2.1 },
    { work_life_balance_rating: 0.5 }, { compensation_rating: 3.5 },
    { management_rating: 4.5 }, { career_growth_rating: 2.5 },
  ]) {
    assert.equal((await post(invalid)).status, 400);
  }
  assert.deepEqual(submissions.map(r => [r.reviewer_user_id, r.employment_status, r.pros, r.cons]), [
    [21, null, null, null], [21, null, null, null], [21, "CURRENT_EMPLOYEE", "Growth", null],
  ]);
  const reviews = await (await route.GET(new NextRequest(url), context)).json();
  assert.deepEqual(reviews.map((r: CompanyReview) => r.overall_rating), [4, 4.5, 3.5]);
  assert.equal(reviews[2].compensation_rating, 1);
  assert.deepEqual(reviews.map((r: CompanyReview) => r.employment_status), [null, null, "CURRENT_EMPLOYEE"]);
  assert.equal(reviews[0].reviewer_user_id, null);
  assert.ok(reviews.every((r: CompanyReview) => r.is_own_review === false));
  submissions.push({ ...submissions[0], review_id: 4, reviewer_user_id: 22 });
  const signedIn = await route.GET(new NextRequest(url, { headers: { authorization: "Bearer " + token } }), context);
  assert.match(signedIn.headers.get("cache-control") ?? "", /no-store/);
  const listed: CompanyReview[] = await signedIn.json();
  assert.deepEqual(listed.map(r => [r.is_own_review, r.reviewer_user_id]), [
    [true, null], [true, 21], [true, 21], [false, null],
  ]);
});

test("authors cannot report their reviews and other users can file new cases after moderation", async t => {
  const env = { ...process.env };
  const base = "https://directus.invalid";
  const secret = "isolated-repeat-review-report-test-key";
  Object.assign(process.env, {
    NEXT_PUBLIC_API_BASE_URL: base, DIRECTUS_URL: base, DIRECTUS_STATIC_TOKEN: "test-only",
    JWT_SECRET: secret, NEXT_PUBLIC_AUTH_DISABLED: "false", AUTH_DEV_BYPASS: "false",
  });
  t.after(() => { process.env = env; });
  const reports: { report_id: number; review_id: number; reporter_user_id: number; status: string }[] = [];
  let legacy = false;
  let author: string | number | null | undefined = "21";
  t.mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
    const { origin, pathname } = new URL(url);
    assert.equal(origin, base);
    if (pathname === "/items/vs_user/21") return Response.json({ data: {
      user_id: 21, role_id: 1, status: "ACTIVE", otp_verified: true,
    } });
    if (pathname === "/items/vs_company_review") {
      const { searchParams } = new URL(url);
      assert.equal(searchParams.get("filter[review_id][_eq]"), "42");
      assert.equal(searchParams.get("filter[company_id][company_code][_eq]"), "DEMO");
      assert.equal(searchParams.get("filter[status][_eq]"), "PUBLISHED");
      if (author === undefined) return new Response(null, { status: 503 });
      return Response.json({ data: author === null ? [] : [{ reviewer_user_id: author }] });
    }
    assert.equal(pathname, "/items/vs_company_review_report");
    assert.equal(init?.method, "POST");
    if (legacy) {
      return Response.json({ errors: [{ extensions: { code: "RECORD_NOT_UNIQUE" } }] }, { status: 400 });
    }
    const row = { ...JSON.parse(String(init.body)), report_id: reports.length + 1 };
    reports.push(row);
    return Response.json({ data: row });
  });
  const load = createJiti(path.resolve("test.js"), { alias: { "@": path.resolve("src") } });
  const route: typeof import("@/app/api/public/companies/[companyCode]/reviews/[reviewId]/reports/route") =
    load("@/app/api/public/companies/[companyCode]/reviews/[reviewId]/reports/route.ts");
  const token = await new SignJWT({ sub: "21" }).setProtectedHeader({ alg: "HS256" })
    .setIssuedAt().sign(new TextEncoder().encode(secret));
  const post = (reason = "SPAM") => route.POST(new NextRequest(
    "https://linkbridge.invalid/api/public/companies/DEMO/reviews/42/reports", {
      method: "POST", headers: { authorization: "Bearer " + token },
      body: JSON.stringify({ reason_code: reason, reporter_user_id: 123, reviewer_user_id: 99, status: "ACTIONED" }),
    }), { params: Promise.resolve({ companyCode: "DEMO", reviewId: "42" }) });
  assert.equal((await post("INVALID")).status, 400);
  const own = await post();
  assert.equal(own.status, 403);
  assert.match((await own.json()).error, /your own review/);
  author = 21;
  assert.equal((await post()).status, 403);
  author = null;
  assert.equal((await post()).status, 404);
  author = undefined;
  assert.equal((await post()).status, 500);
  assert.equal(reports.length, 0);
  author = 22;
  assert.equal((await post()).status, 201);
  reports[0].status = "ACTIONED";
  assert.equal((await post()).status, 201);
  reports[1].status = "DISMISSED";
  assert.equal((await post("OTHER")).status, 201);
  assert.equal((await post()).status, 201);
  assert.deepEqual(reports.map(r => [r.report_id, r.review_id, r.reporter_user_id, r.status]), [
    [1, 42, 21, "ACTIONED"], [2, 42, 21, "DISMISSED"], [3, 42, 21, "PENDING"], [4, 42, 21, "PENDING"],
  ]);
  legacy = true;
  const rejected = await post();
  assert.equal(rejected.status, 409);
  assert.match((await rejected.json()).error, /status are unchanged/);
  assert.equal(reports[0].status, "ACTIONED");
  assert.equal(reports.length, 4);
});
