import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import type { MessageRow, ReviewRow } from "@/modules/vos-admin/reports/types/reports.types";
import { reasons, terminal, type Target } from "../policy";
import { now } from "./repo";

// Read through the existing credentials until cutover. Read only queue
// metadata. Message bodies, reporter IDs and notes stay in the detail routes.
async function metadata<T>(collection: string, fields: string) {
  const result: T[] = [];
  for (;;) {
    const query = new URLSearchParams({ fields, sort: "report_id", limit: "100", offset: String(result.length) });
    const items = await directusItems<T>(collection, { query: query.toString() });
    result.push(...items);
    if (items.length < 100) return result;
  }
}
const statusMap = {
  PENDING: "OPEN",
  UNDER_REVIEW: "UNDER_REVIEW",
  ACTIONED: "ACTION_TAKEN",
  DISMISSED: "DISMISSED",
} as const;
const keys = "report_id,status,reason_code,created_at,reviewed_at,updated_at,reviewed_by_user_id";
export async function archiveQueue(params: URLSearchParams, admin: number) {
  const [messages, reviews] = await Promise.all([
    metadata<MessageRow>("vs_message_report", keys + ",report_scope,conversation_id,message_id,reported_user_id"),
    metadata<ReviewRow>("vs_company_review_report", keys + ",review_id"),
  ]);
  const [users, threads, content] = await Promise.all([
    directusItemsWhereIn<{ user_id: number; user_fname: string; user_lname: string }>(
      "vs_user",
      "user_id",
      [...new Set(messages.map((m) => m.reported_user_id))],
      "user_id,user_fname,user_lname",
    ),
    directusItemsWhereIn<{ conversation_id: number; job_id: number }>(
      "vs_conversation",
      "conversation_id",
      [...new Set(messages.map((m) => m.conversation_id))],
      "conversation_id,job_id",
    ),
    directusItemsWhereIn<{ review_id: number; review_title: string; company_id: number }>(
      "vs_company_review",
      "review_id",
      [...new Set(reviews.map((r) => r.review_id))],
      "review_id,review_title,company_id",
    ),
  ]);
  const [jobs, companies] = await Promise.all([
    directusItemsWhereIn<{ job_id: number; job_title: string }>(
      "vs_job_posting",
      "job_id",
      [...new Set(threads.map((t) => t.job_id).filter(Boolean))],
      "job_id,job_title",
    ),
    directusItemsWhereIn<{ company_id: number; company_name: string }>(
      "vs_company",
      "company_id",
      [...new Set(content.map((r) => r.company_id))],
      "company_id,company_name",
    ),
  ]);
  const people = new Map(users.map((u) => [u.user_id, [u.user_fname, u.user_lname].filter(Boolean).join(" ")]));
  const jobNames = new Map(jobs.map((j) => [j.job_id, j.job_title]));
  const conversations = new Map(threads.map((t) => [t.conversation_id, jobNames.get(t.job_id)]));
  const companyNames = new Map(companies.map((c) => [c.company_id, c.company_name]));
  const titles = new Map(
    content.map((r) => [
      r.review_id,
      [r.review_title, companyNames.get(r.company_id)].filter(Boolean).join(" · "),
    ]),
  );
  const records = [...messages, ...reviews].map((r) => {
    const review = "review_id" in r;
    const target_type: Target = review
      ? "REVIEW"
      : r.report_scope === "CONVERSATION" || !r.message_id
        ? "CONVERSATION"
        : "MESSAGE";
    const title = review
      ? titles.get(r.review_id)
      : [people.get(r.reported_user_id), conversations.get(r.conversation_id)].filter(Boolean).join(" · ");
    const reason = reasons(target_type).find((v) => v.value === r.reason_code);
    const status = statusMap[r.status];
    return {
      id: r.report_id,
      reference: (review ? "R-" : "M-") + r.report_id,
      target_type,
      title: title || (review ? "Company review #" + r.review_id : "Conversation #" + r.conversation_id),
      status,
      severity: reason?.severity ?? 1,
      reason_code: r.reason_code,
      source: "USER",
      reporter_count: 1,
      created_at: r.created_at,
      resolved_at: terminal(status) ? r.reviewed_at || r.updated_at : null,
      assignee_id: r.reviewed_by_user_id,
      processing: null,
      severity_review: false,
    };
  });
  const today = now().slice(0, 10);
  const pending = records.filter((r) => !terminal(r.status));
  const metrics = {
    pending: pending.length,
    high: pending.filter((r) => r.severity === 3).length,
    reviewing: pending.filter((r) => r.status === "UNDER_REVIEW").length,
    resolved: records.filter((r) => r.resolved_at?.slice(0, 10) === today).length,
  };
  const view = params.get("view") || "open",
    status = params.get("status"),
    from = params.get("from"),
    to = params.get("to");
  const q = params.get("q")?.trim().replace(/^#/, "").toLowerCase();
  const filtered = records
    .filter((r) => {
      if (status ? r.status !== status : !["all", "resolved"].includes(view) && terminal(r.status)) return false;
      if (view === "resolved" && r.resolved_at?.slice(0, 10) !== today) return false;
      if (view === "reviewing" && r.status !== "UNDER_REVIEW") return false;
      if (view === "high" && r.severity !== 3) return false;
      if (view === "mine" && r.assignee_id !== admin) return false;
      if (view === "free" && r.assignee_id) return false;
      if ((from && r.created_at.slice(0, 10) < from) || (to && r.created_at.slice(0, 10) > to)) return false;
      if (params.get("reason") && params.get("reason") !== r.reason_code) return false;
      if (params.get("target_type") && params.get("target_type") !== r.target_type) return false;
      if (params.get("severity") && Number(params.get("severity")) !== r.severity) return false;
      return (
        !q || [r.reference, r.id, r.title, r.reason_code.replaceAll("_", " ")].join(" ").toLowerCase().includes(q)
      );
    })
    .sort(
      (a, b) =>
        b.severity - a.severity ||
        a.created_at.localeCompare(b.created_at) ||
        a.id - b.id ||
        a.reference.localeCompare(b.reference),
    );
  const page = Math.max(1, Math.min(Math.ceil(filtered.length / 20), Math.floor(Number(params.get("page"))) || 1));
  return { items: filtered.slice((page - 1) * 20, page * 20), total: filtered.length, page, metrics };
}
