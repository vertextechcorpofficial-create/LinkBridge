import { safeDecryptMessage } from "@/lib/message-encryption";
import { unresolved, terminal, type Target } from "../policy";
import { lookup, scan, all, count, get, insert, invalid, list, now, one, type Filter, type Row } from "./repo";
import { subject, transcript } from "./subjects";

const open = { status: unresolved };
const today = () => ({
  status: ["ACTION_TAKEN", "DISMISSED"],
  resolved_at: { _gte: now().slice(0, 10) + " 00:00:00" },
});
export async function metrics() {
  const [
    pending,
    high,
    jobs,
    resolved,
    appeals,
    failed,
    oldest,
    unassigned,
    worker,
    deliveryFailures,
    overdue,
    pendingOps,
    screeningErrors,
    screened,
    reversals,
    issues,
  ] = await Promise.all([
    count("case", open),
    count("case", { ...open, severity: 3 }),
    all("restriction", { target_type: "JOB", active: 1, kind: "QUARANTINE" }, "id,target_id"),
    count("case", today()),
    count("appeal", { resolved_at: null, ready: 1 }),
    count("operation", { status: ["FAILED", "RECONCILIATION_REQUIRED"] }),
    one("operation", { status: ["REQUESTED", "RETRY_PENDING", "PROCESSING", "VALIDATING"] }),
    count("case", { ...open, severity: 3, assignee_id: null }),
    one("reservation", { target_key: "worker" }),
    count("outbox", { status: "FAILED" }),
    count("edit_request", { status: "OPEN", due_at: { _lte: now() } }),
    count("operation", { status: ["REQUESTED", "PROCESSING", "VALIDATING", "RETRY_PENDING"] }),
    count("job_safety_screening", { created_at: { _gte: now(-86400) }, result: "UNAVAILABLE" }),
    count("job_safety_screening", { created_at: { _gte: now(-86400) } }),
    count("job_safety_screening", {
      result: "HOLD",
      outcome: ["ADMIN_APPROVE", "ADMIN_DISMISS", "ADMIN_REINSTATE"],
    }),
    list(
      "operation",
      { status: ["RECONCILIATION_REQUIRED", "FAILED"] },
      "-id",
      25,
      0,
      "id,status,operation_type,last_error,current_step",
    ),
  ]);
  return {
    pending,
    high,
    issues,
    pendingOps,
    reversals,
    screeningFailureRate: screened ? Math.round((screeningErrors * 100) / screened) : 0,
    quarantined: new Set(jobs.map((j) => j.target_id)).size,
    resolved,
    appeals,
    failed,
    oldest: oldest?.created_at,
    unassigned,
    heartbeat: worker?.heartbeat_at,
    deliveryFailures,
    overdue,
  };
}
export async function queue(q: URLSearchParams, user: number) {
  const page = Math.max(1, Math.min(100000, Number(q.get("page")) || 1)),
    view = q.get("view") || "open";
  const f: Filter = {};
  if (q.get("status")) f.status = q.get("status");
  else if (view !== "all") Object.assign(f, open);
  if (view === "high") f.severity = 3;
  if (view === "resolved") Object.assign(f, today());
  if (view === "quarantined") {
    f.target_type = "JOB";
    const ids = await all("restriction", { target_type: "JOB", kind: "QUARANTINE", active: 1 }, "id,case_id");
    f.id = ids.length ? ids.map((i) => i.case_id) : [-1];
  }
  if (view === "mine") f.assignee_id = user;
  if (view === "free") f.assignee_id = null;
  if (view === "ESCALATED" || view === "AWAITING_EDIT") f.status = view;
  if (view === "appeals") {
    const ids = await all("appeal", { resolved_at: null, ready: 1 }, "id,action_id");
    const actions = ids.length ? await all("action", { id: ids.map((a) => a.action_id) }, "id,case_id") : [];
    f.id = actions.length ? actions.map((a) => a.case_id) : [-1];
    delete f.status;
  }
  for (const key of ["target_type", "severity", "source", "assignee_id"]) if (q.get(key)) f[key] = q.get(key);
  if (q.get("reason")) f.reason_codes = { _contains: q.get("reason") };
  if (q.get("from") || q.get("to"))
    f.created_at = {
      ...(q.get("from") ? { _gte: q.get("from") + " 00:00:00" } : {}),
      ...(q.get("to") ? { _lte: q.get("to") + " 23:59:59" } : {}),
    };
  const term = q.get("q")?.trim().slice(0, 120);
  if (term)
    f._or = [
      { title: { _icontains: term } },
      ...(/^#?\d+$/.test(term) ? [{ id: { _eq: Number(term.replace("#", "")) } }] : []),
    ];
  const [items, total] = await Promise.all([
    list("case", f, "-severity,-reporter_count,created_at,id", 20, (page - 1) * 20),
    count("case", f),
  ]);
  const operations = items.length
    ? await all("operation", { case_id: items.map((c) => c.id), lock_key: { _nnull: true } }, "id,case_id,status")
    : [];
  return {
    items: items.map((c) => ({ ...c, processing: operations.find((o) => o.case_id === c.id)?.status })),
    total,
    page,
  };
}
export async function detail(id: number, admin: number, reason?: string) {
  const item = await get("case", id);
  await insert("access_log", {
    actor_id: admin,
    case_id: id,
    kind: reason ? "EXPAND" : "INVESTIGATE",
    reason: reason?.slice(0, 500),
  });
  const [reports, actions, snapshots, files, history, restrictions, revisions, ops, edits] = await Promise.all([
    all("report", { case_id: id, ready: 1 }),
    all("action", { case_id: id }),
    all("snapshot", { case_id: id }),
    all("evidence", { case_id: id, expired_at: null }, "id,report_id,followup_id,appeal_id"),
    list("case", { id: { _neq: id }, target_type: item.target_type, target_id: item.target_id }, "-id", 20),
    all("restriction", { case_id: id, active: 1 }),
    item.target_type === "JOB"
      ? list("job_revision", { job_id: item.target_id }, "-id", 10)
      : list("content_revision", { case_id: id }, "-id", 10),
    list(
      "operation",
      { case_id: id, operation_type: { _nin: ["REPORT", "FOLLOWUP"] } },
      "-id",
      10,
      0,
      "id,status,current_step,last_error,operation_type,attempt_count",
    ),
    all("edit_request", { case_id: id }),
  ]);
  const followups = reports.length ? await all("followup", { report_id: reports.map((r) => r.id), ready: 1 }) : [];
  const appeals = actions.length ? await all("appeal", { ready: 1, action_id: actions.map((a) => a.id) }) : [];
  const findings =
    item.target_type === "JOB" && revisions.length
      ? await list("job_safety_screening", { revision_id: revisions.map((r) => r.id) }, "-id", 20)
      : [];
  let current: Row | null = null;
  if (["MESSAGE", "CONVERSATION"].includes(item.target_type)) {
    if (reason && reason.trim().length < 4) return invalid("Enter a justification.");
    const thread =
      item.target_type === "MESSAGE"
        ? (await lookup("vs_message", { message_id: item.target_id }, "conversation_id"))?.conversation_id
        : item.target_id;
    if (thread)
      current = {
        messages: await transcript(
          Number(thread),
          item.target_type === "MESSAGE" ? item.target_id : 0,
          reason ? 24 : 10,
        ),
      };
    for (const s of snapshots)
      if (s.payload?.encrypted) {
        const cid = Number(s.payload.conversation_id);
        s.payload = { messages: JSON.parse(safeDecryptMessage(String(s.payload.encrypted), cid) || "[]") };
      }
  } else {
    current = (await subject(item.target_type as Target, item.target_id, 0, 2).catch(() => null))?.data || null;
  }
  const admins = (
    await scan(
      "vs_user",
      { role_id: 3, status: { _nin: ["BLOCKED", "SUSPENDED", "INACTIVE"] } },
      "user_id,user_fname,user_lname",
      "user_id",
    )
  ).map((a) => ({ id: Number(a.user_id), name: [a.user_fname, a.user_lname].filter(Boolean).join(" ") }));
  return {
    admins,
    item,
    reports,
    actions,
    snapshots,
    files,
    history,
    restrictions,
    revisions,
    ops,
    edits,
    followups,
    appeals,
    findings,
    current,
    account: item.subject_id ? await lookup("vs_user", { user_id: item.subject_id }, "status") : null,
    company: item.company_id
      ? await lookup("vs_company", { company_id: item.company_id }, "company_name,verification_status,is_active")
      : null,
    completed: terminal(item.status),
  };
}
