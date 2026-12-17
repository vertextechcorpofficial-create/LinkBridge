import { HttpError } from "@/lib/server/route";
import { retrySeconds } from "../policy";
import { applyHolds, corrections, releaseHolds, queueUpdates, disposition, type Op } from "./enforce";
import { command, validate, type Case } from "./commands";
import {
  all,
  conflict,
  deny,
  ensure,
  get,
  lookup,
  now,
  one,
  patch,
  remove,
  reserve,
  rest,
  type Row,
} from "./repo";
import { keyFor } from "./intake";

async function audit(op: Op, stage: string) {
  const correlation_id = "trust-" + op.id + "-" + stage;
  const record = {
    correlation_id,
    event_type: "MODERATION_" + stage,
    event_category: "TRUST_SAFETY",
    action: op.operation_type,
    status: "SUCCESS",
    actor_type: op.actor_id ? "ADMIN" : "SYSTEM",
    actor_user_id: op.actor_id || null,
    resource_type: "MODERATION_CASE",
    resource_id: String(op.case_id),
    reason: op.desired_state?.reason,
    old_values: { status: op.before_state?.status },
    new_values: { operation: op.id, stage },
    created_at: now(),
  };
  if (!(await lookup("vs_audit_trail", { correlation_id }, "audit_id")))
    await rest("vs_audit_trail", "POST", {}, record);
  if (!(await lookup("vs_audit_trail", { correlation_id }, "audit_id"))) throw Error("Audit not verified");
}
export async function runSteps(op: Op, steps: Record<string, () => Promise<unknown>>, check: () => Promise<void>) {
  for (const [step, work] of Object.entries(steps)) {
    if (await one("operation_step", { operation_id: op.id, step })) continue;
    await check();
    await patch("operation", op.id, { current_step: step, updated_at: now() });
    await work();
    await ensure("operation_step", { operation_id: op.id, step }, {});
  }
}
export async function processOperation(op: Op, verifyWorker?: () => Promise<void>) {
  if (
    !op.case_id ||
    !op.before_state ||
    !op.desired_state ||
    !["REQUESTED", "PROCESSING", "RETRY_PENDING", "VALIDATING"].includes(op.status)
  )
    return;
  const owner = "operation:" + op.id,
    c = op.before_state as unknown as Case,
    d = command.parse(op.desired_state);
  const keys = [keyFor(c.target_type, c.target_id)];
  if (c.subject_id) keys.push("account:" + c.subject_id);
  if (c.company_id && c.target_type !== "COMPANY") keys.push(keyFor("COMPANY", c.company_id));
  const reservations: TablesLease[] = [];
  let release = false;
  try {
    for (const key of keys.sort()) reservations.push(await reserve(key, owner));
    const check = async () => {
      await verifyWorker?.();
      for (const r of reservations) {
        if ((await get("reservation", r.id)).owner_key !== owner) return conflict();
        await patch("reservation", r.id, { heartbeat_at: now(), expires_at: now(180) });
      }
    };
    await check();
    await patch("operation", op.id, { status: "VALIDATING", updated_at: now() });
    const current = await get("case", c.id);
    const started = await one("operation_step", { operation_id: op.id, step: "INTENT" });
    if (op.operation_type === "AUTO_HOLD") {
      if (op.actor_id !== 0 || d.kind !== "QUARANTINE" || c.target_type !== "JOB") return deny();
      const head = await one("job_publication", { job_id: c.target_id });
      if (!started && (current.version !== c.version || head?.revision_id !== d.revision))
        return conflict("Screening superseded.");
    } else {
      const actor = await lookup("vs_user", { user_id: op.actor_id, role_id: 3 }, "user_id,status");
      if (!actor || ["BLOCKED", "SUSPENDED", "INACTIVE"].includes(String(actor.status))) return deny();
      if (!started) await validate(current, d, op.actor_id);
    }
    await patch("operation", op.id, { status: "PROCESSING", updated_at: now() });
    const change = await disposition(c, d, op.actor_id);
    if (op.operation_type === "AUTO_HOLD" && ["ESCALATED", "AWAITING_EDIT"].includes(c.status))
      change.status = c.status;
    const action = async () => {
      const a = await one("action", { operation_id: op.id });
      if (!a) throw Error("Action missing");
      return a;
    };
    await runSteps(
      op,
      {
        INTENT: () => audit(op, "REQUESTED"),
        PROTECT: () => applyHolds(op, c, d),
        CONTENT: () => corrections(op, c, d),
        HISTORY: async () => {
          if (["CLAIM", "REASSIGN", "RELEASE"].includes(d.kind))
            await ensure(
              "assignment",
              { operation_id: op.id },
              { case_id: c.id, actor_id: op.actor_id, assignee_id: change.assignee_id, kind: d.kind },
            );
          await ensure(
            "action",
            { operation_id: op.id },
            {
              case_id: c.id,
              actor_id: op.actor_id,
              subject_id: c.subject_id,
              kind: d.appeal && d.decision ? "APPEAL_" + d.decision : d.kind,
              previous_action_id: d.appeal ? d.reverse : null,
              reason_code: d.reason,
              remarks: d.remarks,
              explanation: d.explanation,
              previous_state: {
                status: c.status,
                version: c.version,
                revision: d.revision,
                severity: c.severity,
                assignee_id: c.assignee_id,
              },
              resulting_state: change as Row,
              reverses_id: d.kind === "REINSTATE" && d.decision !== "MODIFIED" ? d.reverse : null,
            },
          );
        },
        OUTBOX: async () => queueUpdates(op, c, d, await action()),
        CASE: async () => {
          const saved = await action();
          const expected = saved.resulting_state;
          const fresh = await get("case", c.id);
          if (fresh.version === c.version) await patch("case", c.id, expected);
          const verified = await get("case", c.id);
          if (verified.version !== c.version + 1 || verified.status !== expected.status) conflict();
        },
        AUTHORIZE_RELEASE: async () => {
          if (["REINSTATE", "DISMISS", "APPROVE"].includes(d.kind)) await audit(op, "RELEASE_AUTHORIZED");
        },
        RELEASE: () => releaseHolds(op, c, d),
        OUTCOME: () => audit(op, "COMPLETED"),
      },
      check,
    );
    await check();
    await patch("operation", op.id, {
      status: "COMPLETED",
      current_step: "COMPLETED",
      completed_at: now(),
      last_error: null,
      updated_at: now(),
      lock_key: null,
    });
    release = true;
  } catch (error) {
    const after = await get("operation", op.id);
    if (after.status === "COMPLETED") {
      release = true;
      return;
    }
    const rejected =
      error instanceof HttpError &&
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 429 &&
      after.status === "VALIDATING" &&
      !(await one("operation_step", { operation_id: op.id, step: "INTENT" }));
    const delay = retrySeconds[op.attempt_count];
    const status = rejected ? "FAILED" : delay ? "RETRY_PENDING" : "RECONCILIATION_REQUIRED";
    await patch("operation", op.id, {
      status,
      updated_at: now(),
      attempt_count: op.attempt_count + 1,
      next_attempt_at: delay ? now(delay) : null,
      last_error: error instanceof HttpError ? error.message : "Unable to verify step " + after.current_step,
      ...(rejected ? { lock_key: null } : {}),
    });
    release = rejected || reservations.length < keys.length;
  } finally {
    if (release) for (const r of reservations.reverse()) await remove("reservation", r.id);
  }
}
type TablesLease = { id: number };
export async function recoverReservations() {
  for (const r of await all("reservation", { expires_at: { _lt: now() } })) {
    if (r.target_key === "worker") continue;
    if (r.owner_key.startsWith("operation:")) {
      const op = await get("operation", Number(r.owner_key.slice(10)));
      if (!["COMPLETED", "FAILED"].includes(op.status)) continue;
    }
    await remove("reservation", r.id);
  }
}
