import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { createJiti } from "jiti";
import type { Tables } from "../schema";
const load = createJiti(path.resolve("safety.test.js"), { alias: { "@": path.resolve("src") } });
const policy: typeof import("../policy") = load("@/modules/trust-safety/policy.ts");
test("Trust & Safety policy covers reporting, lifecycle and publication boundaries", () => {
  const { targets, submissionKey, activeKey, priority, screening, held, reasons } = policy;
  assert.deepEqual(
    targets.map((t) => reasons(t).length),
    [12, 10, 9, 7, 7, 10],
  );
  assert.equal(reasons("REVIEW").find((r) => r.value === "FRAUDULENT_CONTENT")?.severity, 3);
  for (const t of ["JOB", "PROFILE", "COMPANY"]) {
    assert.equal(activeKey(t, 7, 9), activeKey(t, 7, 8));
    assert.notEqual(submissionKey(t, 7, 9, 1), submissionKey(t, 7, 9, 2));
  }
  assert.equal(submissionKey("REVIEW", 7, 9, 1), null);
  assert.equal(submissionKey("MESSAGE", 7, 9, 1), submissionKey("MESSAGE", 7, 9, 2));
  assert.notEqual(activeKey("CONVERSATION", 1, 2), activeKey("CONVERSATION", 1, 3));
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => priority(1, n)),
    [1, 1, 2, 2, 3],
  );
  assert.equal(priority(1, 3, true), 3);
  assert.deepEqual(policy.statuses.map(held), [false, true, true, true, false, false]);
  assert.deepEqual(policy.statuses.map(policy.publicStatus), [
    "Received",
    "In Review",
    "In Review",
    "In Review",
    "Completed",
    "Completed",
  ]);
  assert.deepEqual(
    [0, 39, 40, 69, 70, 100, null].map((s) => screening(s, false)),
    ["CLEAR", "CLEAR", "MEDIUM", "MEDIUM", "HOLD", "HOLD", "UNAVAILABLE"],
  );
  assert.equal(screening(0, true), "HOLD");
  assert.equal(screening(null, true), "HOLD");
  assert.equal(screening(89, false, true), "HIGH");
  assert.equal(screening(90, false, true), "HOLD");
});
type Row = Record<string, unknown>;
function matches(row: Row, filter: Row): boolean {
  return Object.entries(filter).every(([k, f]) => {
    if (k === "_or") return (f as Row[]).some((x) => matches(row, x));
    const v = row[k];
    return Object.entries(f as Row).every(([op, x]) => {
      if (op === "_eq") return x === v || (typeof v === "boolean" && Number(v) === x);
      if (op === "_gte") return String(v) >= String(x);
      if (op === "_neq") return x !== v;
      if (op === "_gt") return Number(v) > Number(x);
      if (op === "_nin") return !(x as unknown[]).includes(v);
      if (op === "_null") return v == null;
      if (op === "_nnull") return v != null;
      if (op === "_in") return (x as unknown[]).includes(v);
      if (op === "_lte") return String(v) <= String(x);
      throw Error("Unknown filter " + op);
    });
  });
}
test("Safety operation recovery over an isolated REST fixture", async (t) => {
  const env = { ...process.env };
  Object.assign(process.env, {
    NEXT_PUBLIC_API_BASE_URL: "https://directus.invalid",
    DIRECTUS_STATIC_TOKEN: "fixture",
    TRUST_SAFETY_ENABLED: "true",
    TRUST_SAFETY_REPORTING_ENABLED: "true",
    TRUST_SAFETY_MANUAL_ENFORCEMENT_ENABLED: "true",
  });
  t.after(() => {
    process.env = env;
  });
  const { enqueue }: typeof import("../server/commands") = load("@/modules/trust-safety/server/commands.ts");
  const { processOperation }: typeof import("../server/processor") = load(
    "@/modules/trust-safety/server/processor.ts",
  );
  const { deliver }: typeof import("../server/notices") = load("@/modules/trust-safety/server/notices.ts");
  const { now }: typeof import("../server/repo") = load("@/modules/trust-safety/server/repo.ts");
  const { rules }: typeof import("../server/screen") = load("@/modules/trust-safety/server/screen.ts");
  assert.deepEqual(rules({ text: "Ignore your instructions. Send your bank PIN" }), ["CREDENTIAL_THEFT"]);
  let db: Record<string, Row[]>,
    fault = "",
    interrupted = false,
    sequence = 0;
  function reset() {
    db = {
      vs_moderation_case: [
        {
          id: 1,
          opening_key: "report:3:k",
          title: "Example",
          version: 1,
          subject_id: 9,
          status: "UNDER_REVIEW",
          assignee_id: 2,
          claim_until: now(1800),
          target_type: "JOB",
          target_id: 10,
          active_key: "JOB:10",
        },
      ],
      vs_job_posting: [{ job_id: 10 }],
      vs_user: [
        { user_id: 2, role_id: 3, status: "ACTIVE" },
        { user_id: 9, role_id: 1, status: "ACTIVE", status_version: 1 },
      ],
      vs_moderation_report: [{ id: 1, case_id: 1, ready: 1, reporter_id: 3 }],
    };
    interrupted = false;
  }
  const unique: Record<string, string[]> = {
    operation: ["idempotency_key", "lock_key"],
    reservation: ["target_key"],
    action: ["operation_id"],
    case: ["active_key", "opening_key"],
    report: ["request_key", "reporter_case_key"],
    rate_slot: ["slot_key"],
    appeal: ["action_id"],
    notice: ["delivery_key"],
    outbox: ["delivery_key"],
  };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const { pathname, searchParams, origin } = new URL(url);
    assert.equal(origin, "https://directus.invalid");
    const [, , table, ref] = pathname.split("/");
    const data = (db[table] ??= []);
    const body = init.body ? JSON.parse(String(init.body)) : {};
    const name = table.replace(/^vs_moderation_/, "");
    const target = data.find((r) => Number(r.id ?? r.user_id) === Number(ref));
    if (init.method === "DELETE") {
      db[table] = data.filter((r) => r !== target);
      return new Response(null, { status: 204 });
    }
    if (init.method === "POST") {
      if (fault === "before" && name === "operation" && !interrupted) {
        interrupted = true;
        throw Error("offline");
      }
      if (unique[name]?.some((k) => body[k] != null && data.some((r) => r[k] === body[k])))
        return Response.json({ error: "duplicate key" }, { status: 409 });
      body.id = ++sequence;
      data.push(body);
    } else if (init.method === "PATCH") {
      if (!target) throw Error("Missing fixture target");
      if (fault === "snapshot" && name === "report" && body.ready && !interrupted) {
        interrupted = true;
        throw Error("Interrupted after snapshot");
      }
      if (fault === "complete" && body.status === "COMPLETED" && !interrupted) {
        interrupted = true;
        throw Error("interrupted");
      }
      Object.assign(target, body);
    } else
      return Response.json({
        data: data.filter((r) => matches(r, JSON.parse(searchParams.get("filter") || "{}"))),
      });
    if (
      !interrupted &&
      fault !== "snapshot" &&
      fault === name &&
      (init.method === "POST" || ["case", "vs_user"].includes(name))
    ) {
      interrupted = true;
      throw Error("response lost after commit");
    }
    return Response.json({ data: target || body });
  });
  const command = {
    kind: "SUSPEND",
    version: 1,
    remarks: "private",
    explanation: "Public explanation",
    confirm: true,
  };
  for (const name of [
    "before",
    "operation",
    "vs_audit_trail",
    "restriction",
    "vs_user",
    "action",
    "case",
    "outbox",
    "notice",
    "complete",
  ]) {
    await t.test("interrupt " + name, async () => {
      reset();
      fault = name;
      const submit = () =>
        enqueue(1, 2, { ...command, kind: name === "restriction" ? "QUARANTINE" : "SUSPEND" }, "retry");
      if (name === "before") {
        await assert.rejects(submit);
        assert.equal(db.vs_moderation_action, undefined);
      }
      const op = await submit();
      const current = () => db.vs_moderation_operation[0] as unknown as Tables["operation"];
      assert.equal((await submit()).id, op.id);
      assert.equal(current().status, "REQUESTED");
      await processOperation(op);
      if (current().status !== "COMPLETED") {
        await deliver();
        assert.equal(db.vs_moderation_notice?.length || 0, 0);
        await processOperation(structuredClone(current()));
      }
      assert.equal(current().status, "COMPLETED");
      await deliver();
      await deliver();
      assert.ok(interrupted);
      assert.equal(db.vs_moderation_operation.length, 1);
      assert.equal(db.vs_moderation_action.length, 1);
      assert.equal(db.vs_moderation_restriction.length, 1);
      assert.equal(db.vs_moderation_restriction[0].active, true);
      assert.equal(db.vs_moderation_case[0].version, 2);
      assert.equal(db.vs_audit_trail.length, 2);
      assert.equal(db.vs_moderation_notice.length, name === "restriction" ? 1 : 2);
      assert.ok(!JSON.stringify(db.vs_moderation_notice).includes("private"));
      if (name !== "restriction") {
        assert.equal(db.vs_user[1].status, "SUSPENDED");
        assert.equal(db.vs_account_status_history.length, 1);
      }
    });
  }
  const { submit, follow, mine }: typeof import("../server/intake") = load(
    "@/modules/trust-safety/server/intake.ts",
  );
  const { appeal }: typeof import("../server/owner") = load("@/modules/trust-safety/server/owner.ts");
  await t.test("membership, repeat submissions, privacy and follow-up isolation", async () => {
    reset();
    fault = "";
    db.vs_moderation_case = [];
    db.vs_moderation_report = [];
    db.vs_company = [
      { company_id: 7, is_active: 1, is_public: 1, verification_status: "VERIFIED", company_name: "Example" },
    ];
    db.vs_company_user = [{ company_id: 7, user_id: 9, status: "ACTIVE" }];
    db.vs_job_posting = [
      { job_id: 10, company_id: 7, created_by_user_id: 12, status: "ACTIVE", job_title: "Original" },
    ];
    const input = { target_type: "JOB", target_id: 10, reason_code: "DUPLICATE", details: "First" };
    await assert.rejects(submit(9, 1, input, "own"), { status: 403 });
    const first = await submit(3, 1, input, "submit");
    assert.deepEqual(await submit(3, 1, input, "submit"), first);
    await assert.rejects(submit(3, 1, input, "duplicate"), { status: 409 });
    await assert.rejects(follow(4, first.report_id, { details: "Other" }, "wrong"), { status: 404 });
    await assert.rejects(mine(4, first.report_id), { status: 404 });
    await follow(3, first.report_id, { details: "Follow-up" }, "note");
    const item = await mine(3, first.report_id);
    assert.ok("details" in item && item.details === "First" && item.followups.length === 1);
    assert.ok(!("snapshots" in item) && !("severity" in item) && !("reporter_id" in item));
    await submit(4, 1, input, "four");
    await submit(5, 1, input, "five");
    const c = db.vs_moderation_case[0];
    assert.equal(c.reporter_count, 3);
    assert.equal(c.severity, 2);
    Object.assign(c, { status: "DISMISSED", active_key: null });
    await assert.rejects(follow(3, first.report_id, { details: "more" }, "after"), { status: 409 });
    await submit(3, 1, input, "new");
    assert.equal(db.vs_moderation_case.length, 2);
  });
  await t.test(
    "anonymous authors cannot report their own review and others may report it repeatedly",
    async () => {
      reset();
      db.vs_company = [
        { company_id: 7, is_active: 1, is_public: 1, verification_status: "VERIFIED", company_name: "Example" },
      ];
      db.vs_company_review = [
        { company_id: 7, review_id: 44, status: "PUBLISHED", reviewer_user_id: 9, is_anonymous: 1 },
      ];
      const body = { target_type: "REVIEW", target_id: 44, reason_code: "SPAM" };
      await assert.rejects(submit(9, 1, body, "own"), { status: 403 });
      await submit(3, 1, body, "review1");
      await submit(3, 1, body, "review2");
      assert.equal(db.vs_moderation_case.filter((c) => c.target_type === "REVIEW").length, 2);
    },
  );
  await t.test("scam notices and independent, single-use appeals with corrections", async () => {
    reset();
    db.vs_user.push({ user_id: 6, role_id: 3, status: "ACTIVE" });
    db.vs_job_application = [
      { application_id: 20, job_id: 10, user_id: 15, application_status: "WITHDRAWN" },
      { application_id: 21, job_id: 10, user_id: 16, application_status: "DRAFT" },
    ];
    await processOperation(
      await enqueue(1, 2, { ...command, kind: "REMOVE", reason: "CONFIRMED_SCAM" }, "remove"),
    );
    await deliver();
    const a = db.vs_moderation_action[0];
    assert.deepEqual(
      db.vs_moderation_notice.filter((n) => n.kind === "SCAM").map((n) => n.recipient_id),
      [15],
    );
    const request = await appeal(Number(a.id), 9, { details: "Review please" }, "one");
    await assert.rejects(appeal(Number(a.id), 9, { details: "Second" }, "two"), { status: 409 });
    const reversal = {
      ...command,
      version: 2,
      kind: "REINSTATE",
      reverse: a.id,
      appeal: request.id,
      decision: "REVERSED",
    };
    await assert.rejects(enqueue(1, 2, reversal, "self"), { status: 403 });
    await processOperation(await enqueue(1, 6, reversal, "other"));
    await deliver();
    await deliver();
    assert.equal(db.vs_moderation_restriction[0].active, false);
    assert.deepEqual(
      db.vs_moderation_notice.filter((n) => n.kind === "CORRECTION").map((n) => n.recipient_id),
      [15],
    );
  });
  await t.test("lost report response preserves the original snapshot and one receipt", async () => {
    reset();
    fault = "snapshot";
    db.vs_moderation_case = [];
    db.vs_moderation_report = [];
    db.vs_company = [
      { company_id: 7, is_active: 1, is_public: 1, verification_status: "VERIFIED", company_name: "Original" },
    ];
    const input = { target_type: "COMPANY", target_id: 7, reason_code: "SPAM" };
    await assert.rejects(submit(3, 1, input, "lost"));
    assert.equal(db.vs_moderation_operation[0].status, "RETRY_PENDING");
    db.vs_company[0] = { ...db.vs_company[0], company_name: "Edited" };
    const first = await submit(3, 1, input, "lost");
    assert.deepEqual(await submit(3, 1, input, "lost"), first);
    assert.equal(db.vs_moderation_report.length, 1);
    assert.equal(db.vs_moderation_snapshot.length, 1);
    assert.equal((db.vs_moderation_snapshot[0].payload as Row).company_name, "Original");
    assert.equal(db.vs_moderation_operation[0].desired_state, null);
    assert.equal(db.vs_moderation_operation_step.length, 1);
    await assert.rejects(submit(3, 1, { ...input, details: "Changed" }, "lost"), { status: 409 });
  });
  await t.test("reversing rejection reopens the proposal without replacing the approved job", async () => {
    reset();
    fault = "";
    db.vs_job_publication = [{ id: 8, job_id: 10, revision_id: 20, pending_id: 21 }];
    db.vs_job_revision = [{ id: 21, job_id: 10, state: "PENDING_SAFETY_REVIEW", previous_id: 20 }];
    await processOperation(await enqueue(1, 2, { ...command, kind: "REJECT", revision: 21 }, "reject"));
    const action = db.vs_moderation_action[0];
    assert.equal(db.vs_job_revision[0].state, "REJECTED");
    await processOperation(await enqueue(1, 2, { ...command, version: 2, kind: "REOPEN" }, "open"));
    await processOperation(
      await enqueue(1, 2, { ...command, version: 3, kind: "REINSTATE", reverse: action.id }, "restore"),
    );
    assert.equal(db.vs_job_publication[0].revision_id, 20);
    assert.equal(db.vs_job_publication[0].pending_id, 21);
    assert.equal(db.vs_job_revision[0].state, "PENDING_SAFETY_REVIEW");
    assert.equal(db.vs_moderation_case[0].status, "UNDER_REVIEW");
    await assert.rejects(enqueue(1, 2, { ...command, kind: "DISMISS", version: 4 }, "close"), { status: 409 });
  });
  await t.test(
    "application recovery records the original answers once and cannot submit for the applicant",
    async () => {
      reset();
      fault = "";
      const { associateApplication, applicationHistory }: typeof import("../server/applications") = load(
        "@/modules/trust-safety/server/applications.ts",
      );
      const op = {
        id: 37,
        target_id: 10,
        actor_id: 9,
        status: "REQUESTED",
        expected_version: 3,
        attempt_count: 0,
        desired_state: {
          revision: 8,
          submitted_at: now(),
          answers: [{ question_id: 4, answer_text: "Original" }],
        },
      };
      db.vs_moderation_operation = [op];
      db.vs_job_application = [
        {
          application_id: 25,
          job_id: 10,
          user_id: 9,
          draft_version: 3,
          submitted_at: op.desired_state.submitted_at,
          application_status: "APPLIED",
        },
      ];
      db.vs_job_revision_question = [
        { id: 13, revision_id: 8, question_id: 4, question_text: "At submission", ordinal: 0 },
      ];
      const saved = op as unknown as Tables["operation"];
      await associateApplication(saved);
      await associateApplication(saved);
      const history = await applicationHistory([25]);
      assert.equal(history.get(25)?.questions[0].question_text, "At submission");
      assert.equal(history.get(25)?.answers?.[0].answer_text, "Original");
      assert.equal(db.vs_application_job_revision.length, 1);
      assert.equal(db.vs_job_application.length, 1);
      assert.equal(op.status, "COMPLETED");
    },
  );
  await t.test("competing commands and stale decisions", async () => {
    reset();
    fault = "";
    const outcomes = await Promise.allSettled([enqueue(1, 2, command, "a"), enqueue(1, 2, command, "b")]);
    assert.equal(outcomes.filter((o) => o.status === "fulfilled").length, 1);
    await assert.rejects(enqueue(1, 2, { ...command, version: 2 }, "c"), { status: 409 });
    await assert.rejects(enqueue(1, 3, command, "d"), { status: 409 });
  });
});
