import { appealable, held } from "../policy";
import {
  all,
  conflict,
  digest,
  ensure,
  get,
  guarded,
  invalid,
  missing,
  now,
  one,
  patch,
  time,
  type Row,
} from "./repo";
import { alertAdmins } from "./notices";
import { bind, validateEvidence } from "./evidence";
import { extra, keyFor } from "./intake";
import { correctionTarget, stage } from "./revisions";
export async function ownerView(user: number) {
  const actions = await all("action", {
    subject_id: user,
    kind: appealable,
  });
  const decisions = [];
  for (const a of actions) {
    if ((await get("operation", a.operation_id)).status !== "COMPLETED") continue;
    const appeal = await one("appeal", { action_id: a.id, ready: 1 });
    if (
      !appeal &&
      (time(a.created_at) < Date.now() - 30 * 86400000 || (await one("action", { reverses_id: a.id })))
    )
      continue;
    if (
      !appeal &&
      a.kind === "QUARANTINE" &&
      !(await one("restriction", { operation_id: a.operation_id, active: 1 }))
    )
      continue;
    const pending = await one("operation", { lock_key: "case:" + a.case_id });
    const deciding = pending?.desired_state?.appeal === appeal?.id && !!appeal;
    const evidence = appeal
      ? await all("evidence", { appeal_id: appeal.id, owner_id: user, expired_at: null }, "id")
      : [];
    decisions.push({
      id: a.id,
      title: (await get("case", a.case_id)).title,
      kind: a.kind,
      explanation: a.explanation,
      date: a.created_at,
      status: deciding ? "UNDER_REVIEW" : appeal?.status,
      decision: deciding ? null : appeal?.decision,
      statement: appeal?.statement,
      submitted: appeal?.created_at,
      evidence: evidence.map((i) => i.id),
    });
  }
  const edits = [];
  for (const e of await all("edit_request", { owner_id: user, status: "OPEN" })) {
    const c = await get("case", e.case_id);
    edits.push({
      id: e.id,
      title: c.title,
      instruction: e.instruction,
      due: e.due_at,
      type: c.target_type,
      target: c.target_id,
      fields:
        c.target_type === "JOB"
          ? ["job_title", "job_description", "job_qualifications"]
          : (await correctionTarget(c)).fields,
    });
  }
  return { decisions, edits };
}
export async function appeal(id: number, user: number, body: unknown, key: string) {
  const { details, evidence } = extra.parse(body);
  if (!details) return invalid("Explain your appeal.");
  const action = await get("action", id);
  if (
    action.subject_id !== user ||
    !appealable.includes(action.kind) ||
    (await get("operation", action.operation_id)).status !== "COMPLETED"
  )
    return missing();
  if (time(action.created_at) + 30 * 86400000 < Date.now() || (await one("action", { reverses_id: id })))
    return conflict("This decision is no longer eligible for appeal.");
  const request_key = "appeal:" + user + ":" + key;
  if (
    action.kind === "QUARANTINE" &&
    !(await one("restriction", { operation_id: action.operation_id, active: 1 }))
  )
    return conflict("This restriction has already been lifted.");
  if (await one("operation", { lock_key: "case:" + action.case_id }))
    return conflict("This case is being updated.");
  const previous = await one("appeal", { action_id: id });
  if (!previous) await validateEvidence(evidence, user);
  const a = await ensure(
    "appeal",
    { action_id: id },
    { applicant_id: user, statement: details, status: "SUBMITTED", request_key },
  );
  if (a.request_key !== request_key || a.statement !== details) return conflict("An appeal is already on file.");
  if (!a.ready) {
    await bind(evidence, user, action.case_id, { appeal_id: a.id });
    await patch("appeal", a.id, { ready: true });
  }
  await alertAdmins(
    request_key,
    "Independent review requested on case #" + action.case_id,
    action.case_id,
    action.actor_id,
  );
  return { id: a.id };
}
export async function resubmit(id: number, user: number, body: Row, key: string) {
  const edit = await get("edit_request", id);
  if (edit.owner_id !== user) return missing();
  if (edit.status !== "OPEN") return conflict();
  const c = await get("case", edit.case_id);
  const fields =
    c.target_type === "JOB"
      ? ["job_title", "job_description", "job_qualifications"]
      : (await correctionTarget(c)).fields;
  const content: Row = {};
  for (const k of fields)
    if (typeof body[k] === "string" && body[k].trim() && body[k].length <= 5000) content[k] = body[k].trim();
  if (!Object.keys(content).length) return invalid("Enter the corrected content.");
  if (c.target_type === "JOB") return stage(c.target_id, user, content, false, true).then(() => ({ id }));
  else
    await guarded(keyFor(c.target_type, c.target_id), async () => {
      const current = await get("case", c.id);
      if (
        !held(current.status) ||
        current.version !== c.version ||
        (await one("operation", { lock_key: "case:" + c.id }))
      )
        return conflict();
      await ensure(
        "content_revision",
        { submission_key: "edit:" + id + ":" + key },
        {
          edit_id: id,
          case_id: c.id,
          author_id: user,
          target_type: c.target_type,
          target_id: c.target_id,
          content,
          content_hash: digest(content),
          state: "SUBMITTED",
        },
      );
      await patch("case", c.id, { version: c.version + 1, status: "UNDER_REVIEW", updated_at: now() });
      await patch("edit_request", id, { status: "SUBMITTED", submitted_at: now() });
    });
  await alertAdmins("resubmit:" + id, "Correction submitted for case #" + c.id, c.id);
  return { id };
}
