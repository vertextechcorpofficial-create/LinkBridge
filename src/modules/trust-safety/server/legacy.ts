import { randomUUID } from "node:crypto";
import { readBody, readId, json, type RouteContext } from "@/lib/server/route";
import { detail, queue } from "./queries";
import { enqueue } from "./commands";
import { missing, one, invalid } from "./repo";

export async function legacyAdmin(ctx: RouteContext, review: boolean) {
  const actor = Number(ctx.session.userId);
  if (!ctx.params.id) {
    const q = new URLSearchParams(ctx.req.nextUrl.searchParams);
    q.set("target_type", review ? "REVIEW" : q.get("scope") === "CONVERSATION" ? "CONVERSATION" : "MESSAGE");
    return queue(q, actor);
  }
  const legacy_key = (review ? "vs_company_review_report" : "vs_message_report") + ":" + readId(ctx.params);
  const c = await one("case", { legacy_key });
  if (!c) return missing();
  if (ctx.req.method === "GET") return detail(c.id, actor);
  const input = (await readBody(ctx.req)) as Record<string, unknown>;
  const kind =
    input.status === "UNDER_REVIEW"
      ? "CLAIM"
      : input.status === "DISMISSED"
        ? "DISMISS"
        : input.status === "ACTIONED"
          ? (
              {
                WARN_USER: "FINAL_WARNING",
                REMOVE_MESSAGE: "REMOVE",
                SUSPEND_USER: "SUSPEND",
                KEEP_PUBLISHED: "DISMISS",
                HIDE_REVIEW: "QUARANTINE",
                REMOVE_REVIEW: "REMOVE",
                NO_ACTION: "DISMISS",
              } as Record<string, string>
            )[String(input.resolution_action)]
          : undefined;
  if (!kind || !Number.isInteger(input.version))
    return invalid("Use Trust & Safety to review the latest case version before deciding.");
  const op = await enqueue(
    c.id,
    actor,
    {
      kind,
      version: input.version,
      remarks: input.resolution_reason || "Start investigation",
      reason: input.reason,
      explanation: input.explanation,
      messages: c.target_type === "CONVERSATION" && kind === "REMOVE" ? input.target_message_ids : undefined,
      confirm: input.confirm,
    },
    ctx.req.headers.get("idempotency-key") || randomUUID(),
  );
  return json({ operation_id: op.id, status: op.status }, 202);
}
