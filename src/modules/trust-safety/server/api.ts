import { restricted } from "./safety";
import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { authenticateRequest, isAdministratorSession } from "@/lib/authenticated-session";
import { HttpError, json, readId, withRoute, type WithRouteOptions } from "@/lib/server/route";
import { targets } from "../policy";
import { flags } from "./config";
import { all, deny, get, invalid, list, lookup, missing, one, problem, type Row } from "./repo";
import { follow, mine, submit } from "./intake";
import { evidence, upload } from "./evidence";
import { appeal, ownerView, resubmit } from "./owner";
import { detail, metrics, queue } from "./queries";
import { enqueue, retry } from "./commands";
import { affiliated, subject } from "./subjects";
import { screen } from "./screen";
function failure(e: unknown) {
  if (e instanceof HttpError) {
    const response = json({ error: e.message, ...e.extra }, e.status);
    if (e.status === 429) response.headers.set("Retry-After", String(e.extra.retry_after_seconds || 60));
    return response;
  }
  if (e instanceof ZodError)
    return json({ error: "Check the required fields and try again.", code: "INVALID" }, 400);
  return json({ error: "Trust & Safety is unavailable. Please retry shortly.", code: "UNAVAILABLE" }, 503);
}
export async function legacyReport(user: number, role: number, input: Row) {
  try {
    return json({ success: true, ...(await submit(user, role, input, randomUUID())) }, 201);
  } catch (e) {
    return failure(e);
  }
}
export function endpoint(name: string, auth: WithRouteOptions["auth"]) {
  return withRoute(
    async ({ req, params, session }) => {
      return execute().catch(failure);
      async function execute() {
        try {
          const f = flags(),
            q = req.nextUrl.searchParams;
          if (name === "config" && (!f.enabled || !q.has("type"))) return f;
          if (!f.enabled && name === "queue" && auth === "admin" && session && isAdministratorSession(session)) {
            const { archiveQueue } = await import("./archive-queue");
            return await archiveQueue(q, Number(session.userId));
          }
          if (!f.enabled) return missing();
          const caller =
            session ||
            (await authenticateRequest(req, { allowContainment: ["owner", "appeal", "upload"].includes(name) }));
          if (!caller) return problem(401, "AUTH_REQUIRED", "Sign in to continue.");
          const role = Number(caller.roleId),
            user = Number(caller.userId),
            admin = isAdministratorSession(caller);
          if (!user || (!admin && ![1, 2, 4].includes(role))) return deny();
          const id = params.id ? readId(params) : 0;
          const key = req.headers.get("idempotency-key") || randomUUID();
          if (!/^[\w-]{1,72}$/.test(key)) return invalid();
          if (name === "config") {
            const t = targets.find((x) => x === q.get("type"));
            if (!t || !f.reporting || admin) return { ...f, eligible: false };
            await subject(t, Number(q.get("id")), user, role);
            return { ...f, eligible: true };
          }
          if (name === "upload") {
            if (!f.reporting && !f.manual) return missing();
            return json(await upload(req, user), 201);
          }
          if (name === "evidence") return evidence(id, user, admin);
          const body: Row = req.method === "POST" ? await req.json().catch(() => ({})) : {};
          if (!body || typeof body !== "object") return invalid();
          if (name === "submit") return admin ? deny() : json(await submit(user, role, body, key), 201);
          if (name === "mine") return f.mine ? mine(user, id || undefined) : missing();
          if (name === "follow") return f.mine ? follow(user, id, body, key) : missing();
          if (name === "owner") return ownerView(user);
          if (name === "appeal") return appeal(id, user, body, key);
          if (name === "resubmit") return resubmit(id, user, body, key);
          if (auth === "client") {
            const j = await lookup("vs_job_posting", { job_id: id }, "company_id");
            if (!j || !(await affiliated(Number(j.company_id), user))) return missing();
            if (name === "screen") {
              await screen(id, true, user);
              return { ok: true };
            }
            const head = await one("job_publication", { job_id: id });
            const latest = head?.pending_id
              ? await one("job_safety_screening", { revision_id: head.pending_id }, "-id")
              : null;
            const pending = head?.pending_id ? await get("job_revision", head.pending_id) : null;
            return {
              restricted: (await restricted("JOB", id)) || (await restricted("COMPANY", Number(j.company_id))),
              published: head?.revision_id,
              pending: pending?.state,
              retry: latest?.result === "UNAVAILABLE",
              revisions: name === "revisions" ? await list("job_revision", { job_id: id }, "-id", 50) : undefined,
            };
          }
          if (!admin || auth !== "admin") return deny();
          if (name === "metrics") return { ...(await metrics()), user, manual: f.manual };
          if (name === "queue") return queue(q, user);
          if (name === "detail") return detail(id, user, q.get("expand") || undefined);
          if (name === "appeals") return list("appeal", { ready: 1, resolved_at: null });
          if (name === "rescan") {
            await screen(id, false, user, true);
            return { ok: true };
          }
          if (name === "operation") {
            const {
              id: reference,
              case_id,
              target_id,
              target_type,
              operation_type,
              status,
              attempt_count,
              current_step,
              last_error,
              created_at,
              completed_at,
            } = await get("operation", id);
            return {
              operation: {
                id: reference,
                case_id,
                target_id,
                target_type,
                operation_type,
                status,
                attempt_count,
                current_step,
                last_error,
                created_at,
                completed_at,
              },
              steps: await all("operation_step", { operation_id: id }),
            };
          }
          if (name === "retry") return json(await retry(id, user, String(body.remarks || "")), 202);
          let caseId = id;
          if (name === "decision") {
            const a = await get("appeal", id);
            if (!a.ready) return missing();
            const action = await get("action", a.action_id);
            caseId = action.case_id;
            Object.assign(body, {
              appeal: id,
              reverse: action.id,
              kind:
                body.kind === "REVIEW_APPEAL"
                  ? "REVIEW_APPEAL"
                  : body.decision === "UPHELD"
                    ? "UPDATE"
                    : "REINSTATE",
            });
          } else {
            if (body.appeal || body.decision) return invalid();
            if (name === "claim") body.kind = "CLAIM";
            if (name === "reopen") body.kind = "REOPEN";
            if (name === "severity") body.kind = "SEVERITY";
            if (name === "assignment" && !["REASSIGN", "RELEASE"].includes(String(body.kind))) return invalid();
          }
          const op = await enqueue(caseId, user, body, key);
          return json({ operation_id: op.id, status: op.status }, op.status === "COMPLETED" ? 200 : 202);
        } catch (e) {
          return failure(e);
        }
      }
    },
    { auth },
  );
}
