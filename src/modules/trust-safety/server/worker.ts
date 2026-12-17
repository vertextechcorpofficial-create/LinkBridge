import { associateApplication } from "./applications";
import { finishPublication } from "./revisions";
import { setTimeout as wait } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { collections, type Tables } from "../schema";
import { terminal } from "../policy";
import { enabled } from "./config";
import { all, get, guarded, list, now, one, patch, remove, reserve, time } from "./repo";
import { fileRequest, cleanupUnattachedFiles } from "./evidence";
import { deliver, alertAdmins, notify } from "./notices";
import { processOperation, recoverReservations } from "./processor";
import { migrate, reconcile } from "./migration";
import { scanNext } from "./screen";
import { keyFor, recordSubmission } from "./intake";

async function expireFile(item: Tables["evidence"]) {
  await fileRequest("/files/" + item.file_id, { method: "DELETE" });
  await patch("evidence", item.id, { expired_at: now() });
}
export async function cleanup() {
  const cutoff = now(-90 * 86400),
    yesterday = now(-86400);
  for (const slot of await all("rate_slot", { expires_at: { _lte: now() } }, "id"))
    await remove("rate_slot", slot.id);
  for (const op of await all(
    "operation",
    { completed_at: { _lte: yesterday }, desired_state: { _nnull: true } },
    "id",
  ))
    await patch("operation", op.id, { before_state: null, desired_state: null });
  const staged = new Set<number>();
  for (const op of await all(
    "operation",
    {
      operation_type: ["REPORT", "FOLLOWUP"],
      status: ["REQUESTED", "PROCESSING", "RETRY_PENDING", "RECONCILIATION_REQUIRED"],
    },
    "id,desired_state",
  )) {
    const evidence = op.desired_state?.evidence;
    if (Array.isArray(evidence)) for (const id of evidence) staged.add(Number(id));
  }
  for (const e of await all("evidence", { binding_key: null, expired_at: null, created_at: { _lte: yesterday } }))
    await guarded("file:" + e.id, async () => {
      if (!staged.has(e.id) && !(await get("evidence", e.id)).binding_key) await expireFile(e);
    });
  for (const item of await all("case", { hold_retention: 0, resolved_at: { _lte: cutoff } })) {
    await guarded(keyFor(item.target_type, item.target_id), async () => {
      const c = await get("case", item.id);
      if (
        !terminal(c.status) ||
        !c.resolved_at ||
        time(c.resolved_at) > time(cutoff) ||
        c.hold_retention ||
        (await one("operation", { lock_key: "case:" + c.id }))
      )
        return;
      const actions = await all("action", { case_id: c.id }, "id");
      const appeals = actions.length ? await all("appeal", { action_id: actions.map((a) => a.id) }) : [];
      if (appeals.some((a) => !a.resolved_at || time(a.resolved_at) > time(cutoff))) return;
      for (const a of appeals) if (a.statement) await patch("appeal", a.id, { statement: "" });
      for (const e of await all("evidence", { case_id: c.id, expired_at: null })) await expireFile(e);
      for (const s of await all("snapshot", { case_id: c.id, expired_at: null }))
        await patch("snapshot", s.id, { expired_at: now(), payload: null });
      for (const r of await all("report", { case_id: c.id, expired_at: null })) {
        for (const f of await all("followup", { report_id: r.id, expired_at: null }))
          await patch("followup", f.id, { details: null, expired_at: now() });
        await patch("report", r.id, { details: null, expired_at: now() });
      }
    });
  }
  await cleanupUnattachedFiles();
}
async function due() {
  for (const c of await all("case", { claim_until: { _lte: now() } })) {
    if (await one("operation", { lock_key: "case:" + c.id })) continue;
    await guarded(keyFor(c.target_type, c.target_id), async () => {
      const current = await get("case", c.id);
      if (current.version !== c.version || !current.claim_until || time(current.claim_until) > Date.now()) return;
      await patch("case", c.id, {
        claim_until: null,
        assignee_id: null,
        version: c.version + 1,
        updated_at: now(),
      });
    });
  }
  for (const e of await all("edit_request", { status: "OPEN", due_at: { _lte: now(86400) } })) {
    const c = await get("case", e.case_id);
    if (
      !["AWAITING_EDIT", "UNDER_REVIEW"].includes(c.status) ||
      (await one("operation", { lock_key: "case:" + c.id }))
    )
      continue;
    if (time(e.due_at) <= Date.now()) {
      await guarded(keyFor(c.target_type, c.target_id), async () => {
        if ((await get("case", c.id)).version !== c.version) return;
        await alertAdmins("overdue:" + e.id, "Correction overdue on case #" + c.id, c.id);
        await patch("case", c.id, {
          status: "ESCALATED",
          assignee_id: null,
          claim_until: null,
          updated_at: now(),
          version: c.version + 1,
        });
      });
    } else if (!e.reminded_at) {
      await notify(
        "remind:" + e.id,
        e.owner_id,
        "REMINDER",
        "Edit due tomorrow",
        e.instruction,
        c.id,
        null,
        "/linkbridge/safety",
      );
      await patch("edit_request", e.id, { reminded_at: now() });
    }
  }
}
export async function run(mode: string) {
  if (mode === "assess" || mode === "migrate") return migrate(mode === "migrate");
  if (mode === "reconcile") return reconcile();
  if (mode === "enabled") {
    console.log(enabled() ? "on" : "off");
    return;
  }
  if (mode !== "worker" || !enabled()) {
    console.log("Trust & Safety disabled");
    return;
  }
  for (const table of Object.keys(collections)) await list(table as keyof Tables, {}, "id", 1, 0, "id");
  const owner = randomUUID(),
    lock = await reserve("worker", owner);
  let stopping = false,
    maintenance = 0,
    retention = 0;
  const stop = () => {
    stopping = true;
  };
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  const heartbeat = async () => {
    const current = await get("reservation", lock.id);
    if (current.owner_key !== owner) throw Error("Worker lease lost");
    await patch("reservation", lock.id, { heartbeat_at: now(), expires_at: now(180) });
  };
  const interval = setInterval(() => void heartbeat().catch(stop), 30000);
  try {
    await recoverReservations();
    const issues = await reconcile();
    if (issues.some((s) => s.startsWith("case:")))
      await alertAdmins("integrity:" + now().slice(0, 10), "Case keys require reconciliation.", null);
    while (!stopping) {
      try {
        await heartbeat();
        const pending = await list(
          "operation",
          {
            status: ["REQUESTED", "VALIDATING", "PROCESSING", "RETRY_PENDING"],
            _or: [{ next_attempt_at: { _null: true } }, { next_attempt_at: { _lte: now() } }],
          },
          "id",
          10,
        );
        for (const op of pending) {
          if (stopping) break;
          if (op.operation_type === "ASSOCIATE_APPLICATION") {
            await guarded(keyFor("JOB", op.target_id), async () =>
              associateApplication(await get("operation", op.id)),
            ).catch(() => console.warn("Application association awaiting recovery", op.id));
          } else if (["REPORT", "FOLLOWUP"].includes(op.operation_type)) {
            await guarded(keyFor(op.target_type, op.target_id), async () => {
              const fresh = await get("operation", op.id);
              if (["REQUESTED", "RETRY_PENDING", "PROCESSING"].includes(fresh.status))
                await recordSubmission(fresh, fresh.payload_hash);
            }).catch(() => console.warn("Submission awaiting recovery", op.id));
          } else if (op.operation_type === "PUBLISH") {
            await guarded(keyFor("JOB", op.target_id), async () => {
              const fresh = await get("operation", op.id);
              if (["REQUESTED", "RETRY_PENDING", "PROCESSING"].includes(fresh.status))
                await finishPublication(fresh);
            }).catch(() => console.warn("Publication awaiting recovery", op.id));
          } else await processOperation(op, heartbeat);
        }
        if (stopping) break;
        await heartbeat();
        await deliver();
        if (maintenance < Date.now()) {
          await recoverReservations();
          await due();
          if (await one("outbox", { status: "FAILED" }))
            await alertAdmins("delivery:" + now().slice(0, 10), "Safety notices require delivery recovery.", null);
          for (const op of await list("operation", { status: "RECONCILIATION_REQUIRED" }))
            await alertAdmins("recovery:" + op.id, "Reconcile operation #" + op.id, op.case_id);
          maintenance = Date.now() + 60000;
        }
        if (retention < Date.now()) {
          retention = Date.now() + 3600000;
          await cleanup().catch(async () => {
            console.error("Safety cleanup failed");
            await alertAdmins("cleanup:" + now().slice(0, 10), "Evidence retention needs attention", null);
          });
        }
        if (!stopping) await scanNext();
      } catch {
        console.error("Trust & Safety cycle failed. Inspect health and reconciliation queue.");
      }
      await wait(2500);
    }
  } finally {
    clearInterval(interval);
    if ((await get("reservation", lock.id)).owner_key === owner) await remove("reservation", lock.id);
  }
}
