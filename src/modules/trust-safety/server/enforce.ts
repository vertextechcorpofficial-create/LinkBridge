import { activeKey, nextStatus, terminal } from "../policy";
import { needsExplanation, type Case, type Decision } from "./commands";
import type { Tables } from "../schema";
import { companyOwner } from "./subjects";
import {
  all,
  conflict,
  deny,
  ensure,
  get,
  invalid,
  lookup,
  missing,
  now,
  one,
  patch,
  rest,
  scan,
  type Row,
} from "./repo";
import { notify } from "./notices";
import { resolveRevision, returnProposal } from "./revisions";
export type Op = Tables["operation"];
async function account(id: number) {
  const user = await lookup("vs_user", { user_id: id }, "user_id,status,status_version,role_id");
  if (!user || Number(user.role_id) === 3) return deny();
  return user;
}
async function changeAccount(op: Op, id: number, prior: Row, status: string) {
  const current = await account(id),
    version = Number(prior.status_version) + 1;
  if (Number(current.status_version) === version - 1 && current.status === prior.status) {
    await rest(
      "vs_user/" + id,
      "PATCH",
      {},
      { status, status_version: version, ...(status === "SUSPENDED" ? { session_epoch: now() } : {}) },
    );
  }
  const verified = await account(id);
  if (verified.status !== status || Number(verified.status_version) !== version)
    return conflict("Account changed independently.");
  const key = { user_id: id, new_version: version };
  if (!(await lookup("vs_account_status_history", key, "history_id")))
    await rest(
      "vs_account_status_history",
      "POST",
      {},
      {
        ...key,
        prior_version: version - 1,
        prior_status: prior.status,
        new_status: status,
        actor: "ADMIN #" + op.actor_id,
        approver: "ADMIN #" + op.actor_id,
        reason: "Trust & Safety operation " + op.id,
        occurred_at: now(),
      },
    );
}
async function targets(c: Case, d: Decision) {
  if (c.target_type === "MESSAGE" || c.target_type === "CONVERSATION") {
    const ids = d.messages.length ? [...new Set(d.messages)] : c.target_type === "MESSAGE" ? [c.target_id] : [];
    if (!ids.length) return invalid("Select a reported message.");
    const thread =
      c.target_type === "MESSAGE"
        ? (await lookup("vs_message", { message_id: c.target_id }, "conversation_id"))?.conversation_id
        : c.target_id;
    if (!thread) return missing();
    const items = await scan(
      "vs_message",
      { conversation_id: thread, message_id: ids, sender_id: c.subject_id, message_type: { _neq: "SYSTEM" } },
      "message_id,is_deleted,deleted_by",
      "message_id",
    );
    if (items.length !== ids.length) return deny();
    return items.map((m) => ({ t: "MESSAGE", id: Number(m.message_id), prior: m }));
  }
  if (c.target_type === "REVIEW") {
    const prior = await lookup("vs_company_review", { review_id: c.target_id }, "status");
    if (!prior) return missing();
    return [{ t: "REVIEW", id: c.target_id, prior }];
  }
  return [{ t: c.target_type, id: c.target_id, prior: {} }];
}
export async function applyHolds(op: Op, c: Case, d: Decision) {
  if (!["REMOVE", "QUARANTINE", "SUSPEND"].includes(d.kind)) return;
  if (d.kind === "SUSPEND" && c.target_type === "COMPANY" && (await companyOwner(c.target_id)) !== c.subject_id)
    return deny();
  const affected =
    d.kind === "SUSPEND"
      ? [{ t: "ACCOUNT", id: c.subject_id!, prior: await account(c.subject_id!) }]
      : await targets(c, d);
  for (const { t, id, prior } of affected) {
    const key = { operation_id: op.id, target_type: t, target_id: id };
    const prev = await one("restriction", key);
    if (
      !prev &&
      ((t === "MESSAGE" && prior.is_deleted) ||
        (t === "ACCOUNT" &&
          !["ACTIVE", "VERIFIED", "LIMITED", "PENDING_VERIFICATION"].includes(String(prior.status))))
    )
      return conflict("Target already restricted.");
    const hold =
      prev ||
      (await ensure("restriction", key, { case_id: c.id, active: true, kind: d.kind, previous_state: prior }));
    if (t === "ACCOUNT") await changeAccount(op, id, hold.previous_state!, "SUSPENDED");
    if (t === "MESSAGE" && prior.is_deleted && Number(prior.deleted_by) !== op.actor_id)
      return conflict("This message has been deleted separately.");
    if (t === "MESSAGE" && !prior.is_deleted)
      await rest(
        "vs_message/" + id,
        "PATCH",
        {},
        { is_deleted: true, deleted_at: op.created_at, deleted_by: op.actor_id },
      );
    if (t === "REVIEW")
      await rest(
        "vs_company_review/" + id,
        "PATCH",
        {},
        {
          status: d.kind === "REMOVE" ? "REMOVED" : "HIDDEN",
          moderated_by_user_id: op.actor_id,
          moderated_at: op.created_at,
          moderation_reason: d.explanation,
        },
      );
    if (
      t === "MESSAGE" &&
      !(await lookup("vs_message", { message_id: id, is_deleted: 1, deleted_by: op.actor_id }, "message_id"))
    )
      return conflict("Message change could not be verified.");
    if (
      t === "REVIEW" &&
      !(await lookup(
        "vs_company_review",
        { review_id: id, status: d.kind === "REMOVE" ? "REMOVED" : "HIDDEN" },
        "review_id",
      ))
    )
      return conflict("Review change could not be verified.");
    if (!(await get("restriction", hold.id)).active) return conflict();
  }
}
export async function releaseHolds(op: Op, c: Case, d: Decision) {
  if (!["REINSTATE", "DISMISS", "APPROVE", "REMOVE"].includes(d.kind)) return;
  if (d.appeal && d.decision === "MODIFIED") return;
  const original = d.kind === "REINSTATE" && d.reverse ? await get("action", d.reverse) : null;
  if (original && original.case_id !== c.id) return deny();
  const holds = await all("restriction", {
    case_id: c.id,
    active: 1,
    ...(original ? { operation_id: original.operation_id } : { kind: "QUARANTINE" }),
  });
  for (const h of holds) {
    const id = h.target_id,
      prior = h.previous_state;
    const other = await one("restriction", {
      active: 1,
      target_type: h.target_type,
      target_id: id,
      id: { _neq: h.id },
    });
    if (!other && d.kind !== "REMOVE") {
      if (h.target_type === "ACCOUNT" && prior)
        await changeAccount(
          op,
          id,
          { status: "SUSPENDED", status_version: Number(prior.status_version) + 1 },
          String(prior.status),
        );
      if (h.target_type === "MESSAGE") {
        const current = await lookup("vs_message", { message_id: id }, "deleted_by,is_deleted");
        if (current?.is_deleted && current.deleted_by !== original?.actor_id)
          return conflict("Message was separately deleted.");
        await rest("vs_message/" + id, "PATCH", {}, { is_deleted: false, deleted_by: null, deleted_at: null });
      }
      if (h.target_type === "REVIEW")
        await rest(
          "vs_company_review/" + id,
          "PATCH",
          {},
          {
            status: "PUBLISHED",
            moderated_by_user_id: op.actor_id,
            moderated_at: now(),
            moderation_reason: d.explanation || d.reason,
          },
        );
    }
    if (!other && d.kind !== "REMOVE") {
      if (
        h.target_type === "MESSAGE" &&
        !(await lookup("vs_message", { message_id: id, is_deleted: 0 }, "message_id"))
      )
        return conflict("Message restoration could not be verified.");
      if (
        h.target_type === "REVIEW" &&
        !(await lookup("vs_company_review", { review_id: id, status: "PUBLISHED" }, "review_id"))
      )
        return conflict("Review restoration could not be verified.");
    }
    await patch("restriction", h.id, { active: false, lifted_at: now(), lifted_by: op.id });
    const verified = await get("restriction", h.id);
    if (verified.active || verified.lifted_by !== op.id)
      return conflict("Restriction release could not be verified.");
  }
}
export async function corrections(op: Op, c: Case, d: Decision) {
  if (["APPROVE", "REJECT", "REVISE"].includes(d.kind)) await resolveRevision(c, d);
  if (
    c.target_type === "JOB" &&
    ["APPROVE", "REJECT", "REVISE", "DISMISS", "REMOVE", "REINSTATE"].includes(d.kind) &&
    d.decision !== "MODIFIED"
  ) {
    const head = await one("job_publication", { job_id: c.target_id });
    const revision = ["APPROVE", "REJECT", "REVISE"].includes(d.kind) ? d.revision : head?.revision_id;
    if (revision) {
      const finding = await one("job_safety_screening", { revision_id: revision }, "-id");
      if (finding) await patch("job_safety_screening", finding.id, { outcome: "ADMIN_" + d.kind, retry_at: null });
    }
    if (head?.pending_id && d.kind === "REMOVE") {
      await patch("job_revision", head.pending_id, { state: "SUPERSEDED" });
      await patch("job_publication", head.id, { pending_id: null, updated_at: now() });
    }
  }
  if (["APPROVE", "REVISE", "REJECT", "REMOVE", "DISMISS", "REQUEST_EDIT"].includes(d.kind)) {
    for (const edit of await all("edit_request", { case_id: c.id, status: ["OPEN", "SUBMITTED"] })) {
      if (edit.operation_id !== op.id) await patch("edit_request", edit.id, { status: d.kind });
    }
  }
  if (["REQUEST_EDIT", "REVISE"].includes(d.kind))
    await ensure(
      "edit_request",
      { operation_id: op.id },
      {
        case_id: c.id,
        owner_id: c.subject_id!,
        instruction: d.explanation,
        status: "OPEN",
        due_at: now(7 * 86400),
      },
    );
  if (d.kind === "REINSTATE" && d.reverse && d.decision !== "MODIFIED") {
    const action = await get("action", d.reverse);
    if (action.kind === "REJECT") await returnProposal(c, action, true);
  }
  if (d.appeal && d.kind === "REVIEW_APPEAL")
    await patch("appeal", d.appeal, { status: "UNDER_REVIEW", reviewer_id: op.actor_id });
  else if (d.appeal)
    await patch("appeal", d.appeal, {
      status: d.decision,
      reviewer_id: op.actor_id,
      decision: d.explanation,
      resolved_at: now(),
    });
}
export async function disposition(c: Case, d: Decision, actor: number): Promise<Partial<Case>> {
  let status: string = nextStatus[d.kind] ?? c.status;
  if (d.kind === "REINSTATE" && d.reverse) {
    const original = await get("action", d.reverse);
    const outstanding =
      (await one("edit_request", { case_id: c.id, status: ["OPEN", "SUBMITTED"] })) ||
      (await one("restriction", {
        case_id: c.id,
        active: 1,
        kind: "QUARANTINE",
        operation_id: { _neq: original.operation_id },
      })) ||
      (c.target_type === "JOB" && (await one("job_publication", { job_id: c.target_id }))?.pending_id);
    if (original.kind === "REJECT" || d.decision === "MODIFIED" || outstanding) status = "UNDER_REVIEW";
    else if (d.appeal && !terminal(c.status)) status = c.status;
  }
  const assigned = ["CLAIM", "REOPEN"].includes(d.kind)
    ? actor
    : d.kind === "REASSIGN"
      ? d.assignee!
      : ["RELEASE", "ESCALATE"].includes(d.kind) || terminal(status) || status === "AWAITING_EDIT"
        ? null
        : c.assignee_id;
  return {
    status,
    ...(d.kind === "PRESERVE_EVIDENCE"
      ? { hold_retention: true }
      : d.kind === "RELEASE_EVIDENCE"
        ? { hold_retention: false }
        : {}),
    assignee_id: assigned,
    claim_until: assigned ? now(1800) : null,
    version: c.version + 1,
    updated_at: now(),
    active_key: terminal(status)
      ? null
      : (c.active_key ?? activeKey(c.target_type, c.target_id, Number(c.opening_key.split(":")[1]))),
    resolved_at: terminal(status) ? c.resolved_at || now() : null,
    ...(d.kind === "SEVERITY"
      ? {
          severity: d.severity || c.calculated_severity,
          severity_note: d.severity ? d.remarks.slice(0, 500) : null,
          severity_review: false,
        }
      : {}),
  };
}
export async function queueUpdates(op: Op, c: Case, d: Decision, a: Tables["action"]) {
  if (["REVIEW_APPEAL", "PRESERVE_EVIDENCE", "RELEASE_EVIDENCE"].includes(d.kind)) return;
  const send = (id: number | null, kind: string, title: string, message: string, url?: string) =>
    notify("op:" + op.id, id, kind, title, message, c.id, op.id, url);
  if (d.appeal) {
    const appeal = await get("appeal", d.appeal);
    await send(appeal.applicant_id, "APPEAL", "Appeal reviewed", d.explanation);
  }
  if (!d.appeal && (terminal(String(a.resulting_state.status)) || d.kind === "UPDATE")) {
    for (const report of await all("report", { case_id: c.id, ready: 1 }))
      await send(
        report.reporter_id,
        "RESOLUTION",
        "Report update",
        d.kind === "UPDATE" ? d.explanation : "Your report about " + c.title + " has been reviewed.",
      );
  }
  if (!d.appeal && needsExplanation(d.kind) && d.explanation && d.kind !== "UPDATE") {
    const url = d.kind === "SUSPEND" ? "/linkbridge/suspended" : "/linkbridge/safety?action=" + a.id;
    await send(c.subject_id, "DECISION", "Trust & Safety update", d.explanation, url);
    if (c.company_id && c.target_type === "JOB")
      await send(await companyOwner(c.company_id), "DECISION", "Job safety update", d.explanation);
  }
  if (c.target_type === "JOB" && d.kind === "REMOVE" && d.reason === "CONFIRMED_SCAM") {
    const applicants = await scan(
      "vs_job_application",
      { job_id: c.target_id, application_status: { _neq: "DRAFT" } },
      "user_id,application_id",
      "application_id",
    );
    for (let start = 0; start < applicants.length; start += 75) {
      const batch = applicants.slice(start, start + 75);
      const links = await scan(
        "vs_interview_application",
        { application_id: batch.map((a) => a.application_id) },
        "application_id,interview_id",
        "interview_application_id",
      );
      if (!links.length) continue;
      const upcoming = await scan(
        "vs_interview",
        {
          interview_id: links.map((l) => l.interview_id),
          interview_status: ["SCHEDULED", "CONFIRMED", "RESCHEDULED"],
        },
        "interview_id,interviewer_user_id",
        "interview_id",
      );
      for (const iv of upcoming) {
        await ensure(
          "restriction",
          { operation_id: op.id, target_type: "INTERVIEW", target_id: Number(iv.interview_id) },
          { active: true, kind: "SAFETY_HOLD", case_id: c.id },
        );
        await send(
          Number(iv.interviewer_user_id),
          "INTERVIEW_HOLD",
          "Interview paused",
          "Interviews for " + c.title + " have been placed on hold. Do not proceed.",
        );
      }
    }
    for (const app of applicants)
      await send(
        Number(app.user_id),
        "SCAM",
        "Job safety warning",
        "We removed " +
          c.title +
          " for fraudulent activity. Do not attend scheduled interviews. Stop contact and do not send money or personal information.",
        "/linkbridge/freelancer/applications",
      );
  }
  if (d.kind === "REINSTATE" && d.reverse && d.decision !== "MODIFIED") {
    const prev = await get("action", d.reverse);
    for (const n of await all("outbox", {
      operation_id: prev.operation_id,
      kind: "SCAM",
      status: ["QUEUED", "FAILED"],
    }))
      await patch("outbox", n.id, { status: "CANCELLED" });
    for (const n of await all("notice", { operation_id: prev.operation_id, kind: "SCAM" }))
      await send(
        n.recipient_id,
        "CORRECTION",
        "Correction to job safety warning",
        "The earlier removal decision for " + c.title + " has been reversed following review.",
      );
  }
}
