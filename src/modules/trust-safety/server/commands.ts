import { z } from "zod";
import { available, decisions, nextStatus, terminal, type Action } from "../policy";
import type { Tables } from "../schema";
import {
  conflict,
  deny,
  digest,
  duplicate,
  ensure,
  get,
  invalid,
  lookup,
  missing,
  now,
  one,
  patch,
  problem,
  time,
  type Row,
} from "./repo";
import { flags } from "./config";
import { returnProposal } from "./revisions";
export const command = z.object({
  kind: z.enum(Object.keys(nextStatus) as [Action, ...Action[]]),
  version: z.number().int().positive(),
  reason: z.enum(decisions).default("ADMIN_REVIEW"),
  remarks: z.string().trim().min(1).max(2000),
  explanation: z.string().trim().max(1000).default(""),
  assignee: z.number().int().positive().optional(),
  severity: z.number().int().min(0).max(3).optional(),
  messages: z.array(z.number().int().positive()).max(50).default([]),
  reverse: z.number().int().positive().optional(),
  revision: z.number().int().positive().optional(),
  confirm: z.boolean().default(false),
  appeal: z.number().int().positive().optional(),
  decision: z.enum(["UPHELD", "MODIFIED", "REVERSED"]).optional(),
});
export type Decision = z.infer<typeof command>;
export type Case = Tables["case"];
export const leased = (c: Case) => !!c.assignee_id && !!c.claim_until && time(c.claim_until) > Date.now();
export const needsExplanation = (k: string) =>
  [
    "UPDATE",
    "WARN",
    "FINAL_WARNING",
    "REQUEST_EDIT",
    "REVISE",
    "APPROVE",
    "REJECT",
    "SUSPEND",
    "REMOVE",
    "QUARANTINE",
    "REINSTATE",
  ].includes(k);
export async function validate(c: Case, d: Decision, actor: number) {
  const k = d.kind;
  if (c.version !== d.version) return conflict();
  if (
    await one("operation", {
      target_type: c.target_type,
      target_id: c.target_id,
      operation_type: ["REPORT", "FOLLOWUP"],
      status: ["REQUESTED", "PROCESSING", "RETRY_PENDING", "RECONCILIATION_REQUIRED"],
    })
  )
    return conflict("Report information is being saved. Refresh before deciding.");
  if (d.appeal) {
    const a = await get("appeal", d.appeal),
      action = await get("action", a.action_id);
    const start = k === "REVIEW_APPEAL";
    if (
      action.case_id !== c.id ||
      !a.ready ||
      a.resolved_at ||
      (await one("action", { reverses_id: action.id })) ||
      action.actor_id === actor ||
      d.reverse !== action.id ||
      (start
        ? !!d.decision
        : !d.decision || !d.explanation || k !== (d.decision === "UPHELD" ? "UPDATE" : "REINSTATE"))
    )
      return deny();
    if (start) return;
    if (
      d.decision === "REVERSED" &&
      action.kind !== "REJECT" &&
      !(await one("restriction", { operation_id: action.operation_id, active: 1 }))
    )
      return conflict("The original enforcement has already been lifted.");
    if (a.reviewer_id && a.reviewer_id !== actor) return conflict("Take over the appeal with a reason first.");
    if (d.decision === "REVERSED" && action.kind === "REJECT") await returnProposal(c, action);
    if (
      (d.decision === "MODIFIED" || (d.decision === "REVERSED" && action.kind === "REJECT")) &&
      terminal(c.status) &&
      (await one("case", { target_type: c.target_type, target_id: c.target_id, active_key: { _nnull: true } }))
    )
      return conflict("A newer investigation is already open.");
    return;
  }
  if (d.decision || k === "REVIEW_APPEAL" || (d.reverse && k !== "REINSTATE")) return invalid();
  if (k === "PRESERVE_EVIDENCE" || k === "RELEASE_EVIDENCE") {
    if (Boolean(c.hold_retention) === (k === "PRESERVE_EVIDENCE")) return conflict();
    return;
  }
  if (terminal(c.status) !== (k === "REOPEN")) return conflict("Reopen a resolved case before changing it.");
  if (
    k === "REOPEN" &&
    (await one("case", { target_type: c.target_type, target_id: c.target_id, active_key: { _nnull: true } }))
  )
    return conflict("Use the existing active case.");
  if (k === "CLAIM" && leased(c) && c.assignee_id !== actor)
    return conflict("Another administrator owns this case.");
  if (
    k === "REASSIGN" &&
    (!d.assignee ||
      !(await lookup(
        "vs_user",
        { user_id: d.assignee, role_id: 3, status: { _nin: ["SUSPENDED", "BLOCKED"] } },
        "user_id",
      )))
  )
    return invalid("Choose an active administrator.");
  if (k === "RELEASE" && c.assignee_id !== actor) return conflict();
  if (!["CLAIM", "REASSIGN", "REOPEN", "RELEASE"].includes(k)) {
    if (c.assignee_id !== actor || !leased(c)) return conflict("Start the investigation or renew your claim.");
    if (!available(c.target_type).includes(k)) return invalid("Action unavailable for this target.");
  }
  if (d.messages.length && (k !== "REMOVE" || c.target_type !== "CONVERSATION")) return invalid();
  if (k === "SEVERITY" && d.severity === undefined) return invalid();
  if (needsExplanation(k) && !d.explanation) return invalid("Enter the public explanation.");
  if (["SUSPEND", "REMOVE", "QUARANTINE"].includes(k) && !d.confirm) return invalid("Confirm this action.");
  if (
    ["SUSPEND", "WARN", "FINAL_WARNING", "REQUEST_EDIT", "REVISE"].includes(k) &&
    (!c.subject_id || c.subject_id === actor)
  )
    return deny();
  if (["REMOVE", "QUARANTINE"].includes(k) && !(await targetExists(c)))
    return conflict("Content unavailable. Dismiss or escalate this case.");
  if (k === "REINSTATE") {
    if (!d.reverse) return invalid("Select an enforcement action.");
    const prev = await get("action", d.reverse);
    if (
      prev.case_id !== c.id ||
      !["SUSPEND", "REMOVE", "QUARANTINE", "REJECT"].includes(prev.kind) ||
      (await one("action", { reverses_id: prev.id })) ||
      (await one("appeal", { action_id: prev.id, ready: 1, resolved_at: null }))
    )
      return conflict("Check the original action and any outstanding appeal.");
    if (prev.kind === "REJECT") await returnProposal(c, prev);
    else if (!(await one("restriction", { operation_id: prev.operation_id, active: 1 })))
      return conflict("This action has already been lifted.");
  }
  if (["APPROVE", "REJECT", "REVISE"].includes(k)) {
    if (!d.revision) return invalid("Choose a pending revision.");
    const revision = await get(c.target_type === "JOB" ? "job_revision" : "content_revision", d.revision);
    if (c.target_type === "JOB") {
      const head = await one("job_publication", { job_id: c.target_id });
      if (head?.pending_id !== revision.id) return conflict("This proposal has been superseded.");
    } else if (
      !(await one("edit_request", {
        case_id: c.id,
        status: "SUBMITTED",
        id: "edit_id" in revision ? revision.edit_id : 0,
      }))
    )
      return conflict("Choose the current correction.");
    if (
      ("job_id" in revision ? revision.job_id !== c.target_id : revision.case_id !== c.id) ||
      !["SUBMITTED", "PENDING_SAFETY_REVIEW"].includes(revision.state)
    )
      return conflict();
  }
  if (k === "REJECT" && (await one("restriction", { case_id: c.id, active: 1, kind: "QUARANTINE" })))
    return conflict("Resolve the temporary hold before permanently rejecting this revision.");
  if (terminal(String(nextStatus[k]))) {
    if (
      !["APPROVE", "REJECT", "REMOVE", "REINSTATE"].includes(k) &&
      ((c.target_type === "JOB" && (await one("job_publication", { job_id: c.target_id }))?.pending_id) ||
        (await one("edit_request", { case_id: c.id, status: "SUBMITTED" })))
    )
      return conflict("Approve or reject the submitted correction before closing this case.");
    if (
      !["APPROVE", "REJECT", "REINSTATE", "DISMISS", "REMOVE"].includes(k) &&
      ((await one("restriction", { case_id: c.id, active: 1, kind: "QUARANTINE" })) ||
        (await one("edit_request", { case_id: c.id, status: ["OPEN", "SUBMITTED"] })))
    )
      return conflict("Resolve the temporary hold or correction first.");
  }
}
async function targetExists(c: Case) {
  const name = (
    {
      JOB: "job_posting",
      COMPANY: "company",
      PROFILE: "user",
      MESSAGE: "message",
      CONVERSATION: "conversation",
      REVIEW: "company_review",
    } as Record<string, string>
  )[c.target_type];
  const key = (name === "job_posting" ? "job" : name === "company_review" ? "review" : name) + "_id";
  return lookup("vs_" + name, { [key]: c.target_id }, key);
}
export async function enqueue(caseId: number, actor: number, raw: unknown, key: string) {
  const d = command.parse(raw);
  const idempotency_key = "admin:" + actor + ":" + key,
    payload_hash = digest([caseId, d]);
  const existing = await one("operation", { idempotency_key });
  if (existing) {
    if (existing.payload_hash !== payload_hash) return conflict("Request key already used.");
    return existing;
  }
  if (!flags().manual && !["CLAIM", "REASSIGN", "RELEASE", "SEVERITY", "ESCALATE", "UPDATE"].includes(d.kind))
    return problem(503, "PAUSED", "Manual enforcement is disabled.");
  const c = await get("case", caseId);
  await validate(c, d, actor);
  const before: Row = { ...c };
  try {
    const op = await ensure(
      "operation",
      { idempotency_key },
      {
        operation_type: d.kind,
        actor_id: actor,
        case_id: c.id,
        target_type: c.target_type,
        target_id: c.target_id,
        expected_version: c.version,
        payload_hash,
        before_state: before,
        desired_state: d,
        current_step: "REQUESTED",
        status: "REQUESTED",
        attempt_count: 0,
        updated_at: now(),
        lock_key: "case:" + c.id,
      },
    );
    if (op.payload_hash !== payload_hash) return conflict();
    return op;
  } catch (e) {
    if (duplicate(e)) return conflict("A decision is already processing.");
    throw e;
  }
}
export async function retry(id: number, actor: number, note: string) {
  const op = await get("operation", id);
  if (op.status !== "RECONCILIATION_REQUIRED" || !note.trim()) return missing();
  await ensure(
    "operation_step",
    { operation_id: id, step: "RETRY_" + Date.now() },
    { result: { actor, note: note.slice(0, 500) } },
  );
  return patch("operation", id, {
    status: "RETRY_PENDING",
    attempt_count: 0,
    next_attempt_at: now(),
    updated_at: now(),
  });
}
