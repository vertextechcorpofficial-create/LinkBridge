import { z } from "zod";
import {
  activeKey,
  retrySeconds,
  priority,
  publicStatus,
  reasons,
  submissionKey,
  targets,
  terminal,
  type Target,
} from "../policy";
import {
  all,
  digest,
  conflict,
  budget,
  ensure,
  get,
  guarded,
  invalid,
  missing,
  now,
  one,
  patch,
  problem,
} from "./repo";
import { subject, type Subject } from "./subjects";
import { bind, validateEvidence } from "./evidence";
import { alertAdmins, notify } from "./notices";
import type { Tables } from "../schema";
import { flags } from "./config";
export const extra = z.object({
  details: z.string().trim().max(2000).nullish(),
  evidence: z.array(z.number().int().positive()).max(3).default([]),
});
export const intake = extra.extend({
  target_type: z.enum(targets),
  target_id: z.number().int().positive(),
  reason_code: z.string(),
});
export function keyFor(t: string, id: number) {
  return "case:" + t + ":" + id;
}
export async function openCase(
  t: Target,
  id: number,
  user: number,
  s: Subject,
  opening_key: string,
  reason: string,
  severity: number,
) {
  const active_key = activeKey(t, id, user);
  const existing = active_key ? await one("case", { active_key }) : null;
  if (existing) return existing;
  return ensure(
    "case",
    { opening_key },
    {
      active_key,
      target_type: t,
      target_id: id,
      subject_id: s.owner,
      company_id: s.company,
      title: s.title.slice(0, 490),
      profile_type: s.profile,
      source: user ? "USER" : "AI",
      status: "OPEN",
      severity,
      calculated_severity: severity,
      reporter_count: 0,
      reason_code: reason,
      reason_codes: reason,
      version: 1,
      updated_at: now(),
    },
  );
}
export async function recalculate(c: Tables["case"], ai = 0) {
  const reports = await all("report", { case_id: c.id, ready: 1 });
  const distinct = new Set(reports.map((r) => r.reporter_id)).size;
  const codes = [...new Set([...reports.map((r) => r.reason_code), c.reason_code].filter(Boolean))];
  const prior = !!(await one("case", {
    id: { _neq: c.id },
    target_type: c.target_type,
    target_id: c.target_id,
    status: "ACTION_TAKEN",
    reason_code: codes,
    resolved_at: { _gte: now(-90 * 86400) },
  }));
  // A prior volume or history boost must never become the next calculation's base.
  const previousAI =
    c.source === "USER"
      ? 0
      : Math.max(
          2,
          ...(await all("snapshot", { case_id: c.id, capture_type: "SCREENING" }, "id,source_key")).map((s) =>
            s.source_key.endsWith(":high") ? 3 : 2,
          ),
        );
  const base = Math.max(ai, previousAI, 1, ...reports.map((r) => r.severity));
  const calculated = priority(base, distinct, prior);
  const source = ai || c.source !== "USER" ? (distinct ? "BOTH" : "AI") : "USER";
  const out = await patch("case", c.id, {
    severity: c.severity_note ? c.severity : calculated,
    calculated_severity: calculated,
    severity_review: !!c.severity_note && calculated === 3 && c.severity < 3,
    reason_codes: codes.join(","),
    source,
    reporter_count: distinct,
    updated_at: now(),
  });
  if (calculated === 3) await alertAdmins("high:" + c.id, "High priority case #" + c.id, c.id);
  return out;
}
type Operation = Tables["operation"];
type Payload = {
  evidence: number[];
  details?: string | null;
  report?: number;
  target?: Subject;
  reason?: { value: string; label: string; severity: number };
};

async function accept(
  request_key: string,
  hash: string,
  user: number,
  t: string,
  id: number,
  payload: Payload,
  c?: Tables["case"],
) {
  await validateEvidence(payload.evidence, user);
  const op = await ensure(
    "operation",
    { idempotency_key: request_key },
    {
      actor_id: user,
      operation_type: payload.report ? "FOLLOWUP" : "REPORT",
      target_id: id,
      target_type: t,
      expected_version: c?.version || 0,
      case_id: c?.id || null,
      desired_state: { ...payload },
      payload_hash: hash,
      status: "REQUESTED",
      current_step: "REQUESTED",
      updated_at: now(),
      attempt_count: 0,
    },
  );
  return recordSubmission(op, hash);
}

export async function submit(user: number, role: number, raw: unknown, key: string) {
  const input = intake.parse(raw);
  const { target_type: t, target_id: id, details, evidence } = input;
  const request_key = "report:" + user + ":" + key;
  const hash = digest(input);
  return guarded(keyFor(t, id), async () => {
    const op = await one("operation", { idempotency_key: request_key });
    if (op) return { report_id: await recordSubmission(op, hash) };
    if (!flags().reporting) return problem(503, "PAUSED", "Reporting is temporarily paused.");
    const reason =
      reasons(t).find((r) => r.active && r.value === input.reason_code) ?? invalid("Select a report reason.");
    const target = await subject(t, id, user, role);
    const active = activeKey(t, id, user);
    const c = active ? await one("case", { active_key: active }) : undefined;
    const reporterKey = submissionKey(t, id, user, c?.id || 0);
    const duplicate =
      reporterKey && (c || t === "MESSAGE") ? await one("report", { reporter_case_key: reporterKey }) : undefined;
    if (duplicate?.ready)
      return problem(409, "ALREADY_REPORTED", "You already reported this item. View your report for updates.", {
        report_id: duplicate.id,
      });
    if (
      duplicate ||
      (await one("operation", {
        target_type: t,
        target_id: id,
        operation_type: "REPORT",
        actor_id: user,
        status: ["REQUESTED", "PROCESSING", "RETRY_PENDING", "RECONCILIATION_REQUIRED"],
      })) ||
      (c && (await one("operation", { lock_key: "case:" + c.id })))
    )
      return conflict("An earlier change is being processed. Retry shortly.");
    await budget("report:" + user, 5, 900);
    return { report_id: await accept(request_key, hash, user, t, id, { target, reason, evidence, details }, c) };
  });
}

export async function follow(user: number, id: number, raw: unknown, key: string) {
  const report = await get("report", id);
  if (report.reporter_id !== user || !report.ready) return missing();
  const input = extra.parse(raw);
  if (!input.details && !input.evidence.length) return invalid("Add a comment or screenshot.");
  const head = await get("case", report.case_id);
  const request_key = "follow:" + user + ":" + id + ":" + key;
  const hash = digest(input);
  return guarded(keyFor(head.target_type, head.target_id), async () => {
    const op = await one("operation", { idempotency_key: request_key });
    if (op) return { id: await recordSubmission(op, hash) };
    const c = await get("case", head.id);
    if (terminal(c.status)) return problem(409, "RESOLVED", "This report is complete.");
    if (await one("operation", { lock_key: "case:" + c.id })) return conflict("This case is being updated.");
    await budget("follow:" + id, 5, 3600);
    return { id: await accept(request_key, hash, user, c.target_type, c.target_id, { ...input, report: id }, c) };
  });
}

// Both callers hold the target reservation. A committed submission can always be
// replayed from its receipt, even after evidence expires or the target disappears.
export async function recordSubmission(op: Operation, hash: string) {
  if (op.payload_hash !== hash) return conflict("The submission changed. Start a new request.");
  const request_key = op.idempotency_key;
  const receipt = await one("operation_step", { operation_id: op.id, step: "RECORDED" });
  if (op.status === "COMPLETED" && receipt?.result?.id) return Number(receipt.result.id);
  if (!op.desired_state || !["REQUESTED", "PROCESSING", "RETRY_PENDING"].includes(op.status))
    return conflict("Submission needs administrator review.");
  const p = op.desired_state as unknown as Payload;
  const user = op.actor_id,
    t = op.target_type as Target,
    id = op.target_id;
  try {
    await patch("operation", op.id, { status: "PROCESSING", current_step: "RECORD", updated_at: now() });
    const c = op.case_id
      ? await get("case", op.case_id)
      : await openCase(t, id, user, p.target!, request_key, p.reason!.value, p.reason!.severity);
    if (!op.case_id) await patch("operation", op.id, { case_id: c.id, updated_at: now() });
    let reference: number;
    if (p.report) {
      const f = await ensure(
        "followup",
        { request_key },
        { report_id: p.report, reporter_id: user, details: p.details || null, created_at: op.created_at },
      );
      if (!f.ready) {
        await bind(p.evidence, user, c.id, { followup_id: f.id });
        await patch("followup", f.id, { ready: true });
      }
      await notify(
        request_key,
        c.assignee_id,
        "FOLLOWUP",
        "New report information",
        "New evidence on case #" + c.id,
        c.id,
        op.id,
        "/linkbridge/admin/reports?case=" + c.id,
      );
      reference = f.id;
    } else {
      const r = await ensure(
        "report",
        { request_key },
        {
          case_id: c.id,
          reporter_id: user,
          reason_code: p.reason!.value,
          reason_label: p.reason!.label,
          severity: p.reason!.severity,
          details: p.details || null,
          reporter_case_key: submissionKey(t, id, user, c.id),
          created_at: op.created_at,
        },
      );
      if (r.case_id !== c.id || r.reporter_id !== user) return conflict();
      await ensure(
        "snapshot",
        { source_key: "report:" + r.id },
        {
          case_id: c.id,
          report_id: r.id,
          payload: p.target!.data,
          capture_type: "ORIGINAL",
          created_at: op.created_at,
        },
      );
      if (!r.ready) {
        await bind(p.evidence, user, c.id, { report_id: r.id });
        await patch("report", r.id, { ready: true });
      }
      await recalculate(c);
      await notify(
        request_key,
        user,
        "RECEIVED",
        "Report received",
        "We received report RPT-" + r.id + ".",
        c.id,
        op.id,
      );
      reference = r.id;
    }
    await ensure("operation_step", { operation_id: op.id, step: "RECORDED" }, { result: { id: reference } });
    await patch("operation", op.id, {
      status: "COMPLETED",
      current_step: "COMPLETED",
      updated_at: now(),
      completed_at: now(),
      desired_state: null,
      last_error: null,
    });
    return reference;
  } catch (error) {
    const after = await get("operation", op.id);
    if (after.status === "COMPLETED")
      return Number((await one("operation_step", { operation_id: op.id, step: "RECORDED" }))?.result?.id);
    const delay = retrySeconds[after.attempt_count];
    await patch("operation", op.id, {
      status: delay ? "RETRY_PENDING" : "RECONCILIATION_REQUIRED",
      next_attempt_at: delay ? now(delay) : null,
      attempt_count: after.attempt_count + 1,
      updated_at: now(),
      last_error: "Report receipt could not be verified.",
    });
    throw error;
  }
}
export async function mine(user: number, id?: number) {
  const reports = await all("report", { reporter_id: user, ready: 1, ...(id ? { id } : {}) });
  const out = [];
  for (const r of reports.reverse()) {
    const c = await get("case", r.case_id);
    const running = await one("operation", { lock_key: "case:" + c.id });
    const item = {
      id: r.id,
      type: c.target_type,
      title: c.title,
      submitted: r.created_at,
      reason: r.reason_label,
      status: publicStatus(String(running?.before_state?.status || c.status)),
    };
    if (id) {
      const [files, updates, followups] = await Promise.all([
        all("evidence", { owner_id: user, case_id: c.id, expired_at: null }),
        all("action", { case_id: c.id, created_at: { _gte: r.created_at } }),
        all("followup", { report_id: id, reporter_id: user, ready: 1 }),
      ]);
      const media = (name: "report_id" | "followup_id", v: number) =>
        files.filter((e) => e[name] === v).map((e) => e.id);
      return {
        ...item,
        details: r.details,
        expired: !!r.expired_at,
        evidence: media("report_id", id),
        followups: followups.map((f) => ({
          id: f.id,
          details: f.details,
          created: f.created_at,
          evidence: media("followup_id", f.id),
        })),
        updates: updates
          .filter(
            (a) =>
              a.operation_id !== running?.id &&
              (a.kind === "UPDATE" || a.previous_state.status !== a.resulting_state.status),
          )
          .map((a) => ({
            date: a.created_at,
            text: a.kind === "UPDATE" ? a.explanation : publicStatus(String(a.resulting_state.status)),
          })),
      };
    }
    out.push(item);
  }
  if (id) return missing();
  return out;
}
