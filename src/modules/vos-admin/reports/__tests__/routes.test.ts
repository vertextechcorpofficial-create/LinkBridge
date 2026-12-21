import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { createJiti } from "jiti";
import { SignJWT } from "jose";
import { NextRequest } from "next/server";
import { encryptMessage } from "../../../../lib/message-encryption";

test("admin moderation routes against an isolated Directus fixture", async t => {
  const env = { ...process.env };
  const secret = "isolated-moderation-test-signing-key";
  const base = "https://directus.invalid";
  Object.assign(process.env, {
    AUTH_DEV_BYPASS: "false", NEXT_PUBLIC_AUTH_DISABLED: "false", JWT_SECRET: secret,
    NEXT_PUBLIC_API_BASE_URL: base, DIRECTUS_URL: base, DIRECTUS_STATIC_TOKEN: "test-only",
    MESSAGE_ENCRYPTION_KEY: Buffer.alloc(32, 5).toString("base64"),
  });
  t.after(() => { process.env = env; });
  const jiti = createJiti(path.resolve("test.js"), { alias: { "@": path.resolve("src") } });
  const messages: typeof import("@/app/api/vos-admin/reports/messages/[id]/route") = jiti(
    "@/app/api/vos-admin/reports/messages/[id]/route.ts");
  const reviews: typeof import("@/app/api/vos-admin/reports/reviews/[id]/route") = jiti(
    "@/app/api/vos-admin/reports/reviews/[id]/route.ts");
  const pending: typeof import("@/app/api/vos-admin/reports/pending-count/route") = jiti(
    "@/app/api/vos-admin/reports/pending-count/route.ts");
  const list: typeof import("@/app/api/vos-admin/reports/messages/route") = jiti(
    "@/app/api/vos-admin/reports/messages/route.ts");
  const submit: typeof import("@/app/api/shared/messaging/messages/[messageId]/report/route") = jiti(
    "@/app/api/shared/messaging/messages/[messageId]/report/route.ts");
  const token = (user: number) => new SignJWT({ sub: String(user) })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().sign(new TextEncoder().encode(secret));
  const admin = await token(1);
  const reporter = await token(2);
  function request(body?: object, auth = admin, method = "PATCH") {
    return new NextRequest("https://linkbridge.invalid/api", {
      method: body ? method : "GET", headers: auth ? { authorization: "Bearer " + auth } : {},
      body: body && JSON.stringify(body),
    });
  }
  const params = { params: Promise.resolve({ id: "10" }) };
  const users = [1, 2, 3].map(user_id => ({
    user_id, user_email: user_id + "@example.org", role_id: user_id === 1 ? 3 : 1,
    role: user_id === 1 ? "ADMIN" : "FREELANCER", status: "ACTIVE", otp_verified: true,
  }));
  const report = { report_id: 10, status: "PENDING", reporter_user_id: 2, reason_code: "SPAM" };
  const messageReport = { ...report, reference_no: "RPT-MSG-8F4K2M", message_id: 8, conversation_id: 4, reported_user_id: 3 };
  const reviewReport = { ...report, reference_no: "RPT-REV-3A9X1P", review_id: 7 };
  const review = { review_id: 7, reviewer_user_id: 3, company_id: 5, status: "PUBLISHED" };
  const thread = [8, 9, 11].map(message_id => ({
    message_id, conversation_id: message_id === 11 ? 12 : 4, sender_id: message_id === 9 ? 2 : 3,
    message_content: encryptMessage("Example " + message_id, 4), message_type: "TEXT", is_deleted: false,
    created_at: "2026-12-15T12:00:00",
  }));
  const conversation = { conversation_id: 4, client_id: 2, freelancer_id: 3 };
  const notices: { user_id: number; title: string; message: string; action_url?: string | null; created_at: string }[] = [];
  const audits: { actor_user_id: number; status: string }[] = [];
  const submissions: { report_scope?: string; message_id: number }[] = [];
  let rejectAudit = false;
  let rejectScope = false;
  t.mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
    const { origin, pathname, searchParams: query } = new URL(url);
    assert.equal(origin, base);
    const [, , table, id] = pathname.split("/");
    const body = init?.body && JSON.parse(String(init.body));
    const data = (value: unknown) => Response.json({ data: value });
    if (table === "vs_message_report" && init?.method === "POST") {
      submissions.push(body);
      if (rejectScope && body.report_scope) return Response.json({ error: "Unknown field report_scope" }, { status: 400 });
      return data(body);
    }
    if (table === "vs_message_report" || table === "vs_company_review_report") {
      const row = table === "vs_message_report" ? messageReport : reviewReport;
      if (query.get("filter")?.includes("report_scope")) {
        return Response.json({ errors: [{ message: "Unknown field report_scope" }] }, { status: 400 });
      }
      if (body) {
        if (body.query.filter.status._eq !== row.status) return data([]);
        Object.assign(row, body.data);
      }
      if (query.has("aggregate[count]")) return data([{ status: row.status, count: { report_id: "1" } }]);
      return data([row]);
    }
    if (table === "vs_user") {
      const user = users.find(u => u.user_id === Number(id));
      if (body && user) Object.assign(user, body);
      return data(id ? user : users);
    }
    if (table === "vs_message") {
      if (id) return data(thread.find(m => m.message_id === Number(id)));
      if (query.has("aggregate[count]")) return data([{ count: { message_id: "2" } }]);
      if (body) {
        assert.equal(body.query.filter.conversation_id._eq, 4);
        assert.equal(body.query.filter.sender_id._eq, 3);
        return data([Object.assign(thread[0], body.data)]);
      }
      // Include wrong-owner and cross-thread IDs in validation reads to test the server guard.
      return data(query.get("fields")?.includes("message_content") ? thread.slice(0, 2) : thread);
    }
    if (table === "vs_conversation") return data(id ? conversation : [conversation]);
    if (table === "vs_message_attachment") return data([{ message_id: 8, file_name: "evidence.pdf" }]);
    if (table === "vs_company_review") return data(body ? Object.assign(review, body) : [review]);
    if (table === "vs_company") return data([{ company_id: 5, company_name: "Sample" }]);
    if (table === "vs_audit_trail") {
      if (rejectAudit) return new Response(null, { status: 500 });
      audits.push(body);
      return data(body);
    }
    if (table === "vs_notification_event") return data({ event_id: 20 });
    if (table === "vs_freelancer_notification") { notices.push(body); return data(body); }
    if (["vs_account_restriction", "vs_account_status_history", "vs_audit_config"].includes(table)) return data([]);
    throw new Error("Unexpected fixture URL " + url);
  });

  for (const [auth, expected] of [["", 401], [reporter, 403]] as const) {
    const response = await messages.GET(request(undefined, auth), params);
    assert.equal(response.status, expected);
    assert.equal(response.headers.get("cache-control"), "no-store");
  }
  assert.equal(audits.length, 0);
  assert.deepEqual(await (await pending.GET(request())).json(), {
    jobsPending: 0,
    companiesPending: 0,
    profilesPending: 0,
    messagesPending: 1,
    reviewsPending: 1,
    totalPending: 2,
  });
  const page = await (await list.GET(request())).json();
  assert.equal(page.counts.pending, 1);
  assert.equal(page.items[0].preview, "Example 8");
  assert.equal(page.items[0].report_scope, "MESSAGE");
  for (const scope of ["MESSAGE", "CONVERSATION"]) {
    const req = request();
    req.nextUrl.searchParams.set("scope", scope);
    const filtered = await (await list.GET(req)).json();
    assert.equal(filtered.total, scope === "MESSAGE" ? 1 : 0);
  }
  const opened = await messages.GET(request(), params);
  assert.equal(opened.headers.get("cache-control"), "no-store");
  const { item } = await opened.json();
  assert.equal(item.status, "UNDER_REVIEW");
  assert.equal(item.context_messages[0].is_reported_target, true);
  assert.deepEqual(item.context_messages[0].attachments, ["evidence.pdf"]);
  assert.equal(item.context_messages[0].message_content, "Example 8");
  await messages.GET(request(), params);
  assert.equal(audits.length, 1);
  const decision = {
    status: "ACTIONED",
    resolution_action: "REMOVE_MESSAGE",
    resolution_reason: "Private reason",
    admin_response: "Detailed full response shown only on the My Reports page.",
  };
  for (const id of [9, 11, 999]) {
    const invalid = await messages.PATCH(request({ ...decision, target_message_ids: [8, id] }), params);
    assert.equal(invalid.status, 400);
  }
  assert.equal(thread[0].is_deleted, false);
  assert.equal((await messages.PATCH(request(decision), params)).status, 200);
  assert.equal(thread[0].is_deleted, true);
  assert.equal((await messages.PATCH(request(decision), params)).status, 409);
  assert.equal(notices.length, 1);
  assert.equal(notices[0].user_id, 2);
  assert.equal(notices[0].title, "Report reviewed");
  assert.equal(notices[0].action_url, "/linkbridge/freelancer/reports?report=RPT-MSG-8F4K2M");
  assert.match(notices[0].message, /has been reviewed\. Thank you for helping keep LinkBridge safe\./);
  assert.doesNotMatch(JSON.stringify(notices[0]), /Private reason|REMOVE_MESSAGE|Detailed full response/);
  assert.equal(audits[1].actor_user_id, 1);

  for (const action of ["WARN_USER", "SUSPEND_USER"]) {
    messageReport.status = "UNDER_REVIEW";
    const res = await messages.PATCH(request({ ...decision, resolution_action: action }), params);
    assert.deepEqual((await res.json()).warnings, []);
    assert.equal(notices.at(-2)?.user_id, 3);
    assert.ok(notices.at(-2)?.action_url);
  }
  assert.equal(users[2].status, "SUSPENDED");
  assert.equal(notices.at(-2)?.message, "Private reason");
  const reviewDetail = await (await reviews.GET(request(), params)).json();
  assert.equal(reviewDetail.item.company.company_name, "Sample");
  assert.equal(reviewReport.status, "UNDER_REVIEW");
  rejectAudit = true;
  const hidden = await reviews.PATCH(request({ ...decision, resolution_action: "HIDE_REVIEW" }), params);
  assert.equal(review.status, "HIDDEN");
  assert.match((await hidden.json()).warnings[0], /audit/);
  assert.equal(notices.at(-1)?.user_id, 2);
  rejectAudit = false;
  for (const [resolution_action, expected] of [["KEEP_PUBLISHED", "PUBLISHED"], ["REMOVE_REVIEW", "REMOVED"]]) {
    reviewReport.status = "UNDER_REVIEW";
    const res = await reviews.PATCH(request({ ...decision, resolution_action }), params);
    assert.equal(res.status, 200);
    assert.equal(review.status, expected);
  }
  reviewReport.status = "UNDER_REVIEW";
  const dismissed = await reviews.PATCH(request({ status: "DISMISSED", resolution_reason: "No violation" }), params);
  assert.equal(dismissed.status, 200);
  assert.equal(review.status, "REMOVED");
  // Different decisions on the same report produce the same notification (without leaking outcome/reason).
  const prevReviewNotice = notices.at(-2);
  const lastNotice = notices.at(-1);
  assert.ok(lastNotice?.created_at && prevReviewNotice);
  assert.deepEqual(lastNotice, { ...prevReviewNotice, created_at: lastNotice.created_at });
  assert.match(String(notices[0].message), /message report has been reviewed/i);
  assert.doesNotMatch(String(notices[0].message), /Report #10/i);
  assert.match(String(lastNotice.message), /company review report on Sample has been reviewed/i);
  assert.equal(lastNotice.action_url, "/linkbridge/freelancer/reports?report=RPT-REV-3A9X1P");
  assert.doesNotMatch(String(lastNotice.message), /No violation|DISMISSED|REMOVE_REVIEW|Report #10/);
  const post = (messageId: string) => submit.POST(request({ reason_code: "SPAM", conversation_id: 4 }, reporter, "POST"),
    { params: Promise.resolve({ messageId }) });
  // Message 8 was already reported by reporter 2 in the fixture -> 409 duplicate bubble report
  assert.equal((await post("8")).status, 409);
  assert.equal((await post("9")).status, 400);
  rejectScope = true;
  assert.equal((await post("0")).status, 200);
  assert.deepEqual(submissions.map(row => row.report_scope), ["CONVERSATION", undefined]);
});
