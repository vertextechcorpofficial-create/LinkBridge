import { safeDecryptMessage } from "@/lib/message-encryption";
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import { badRequest, HttpError } from "@/lib/server/route";
import type {
  Conversation, MessageReportDetail, MessageReportItem, MessageRow, ReportFilters, TranscriptRow,
} from "../types/reports.types";
import { buildConversationContextWindow } from "./reports.helpers";
import { countRows, countsFor, fetchUsers, patchReport, readReport, reportRows, type ReportUpdate } from "./reports.repo";
import { decryptMessageReportSnapshot } from "./snapshot.service";

const messageFields = "message_id,conversation_id,sender_id,message_content,message_type,is_deleted,created_at";
async function enrich(rows: MessageRow[]) {
  const [users, conversations, targets] = await Promise.all([
    fetchUsers(rows.flatMap(r => [r.reporter_user_id, r.reported_user_id, r.reviewed_by_user_id])),
    directusItemsWhereIn<Conversation>("vs_conversation", "conversation_id",
      [...new Set(rows.map(r => r.conversation_id))], "conversation_id,job_id,client_id,freelancer_id,conversation_type,status"),
    directusItemsWhereIn<TranscriptRow>("vs_message", "message_id",
      [...new Set(rows.map(r => r.message_id))], messageFields),
  ]);
  const jobs = await directusItemsWhereIn<{ job_id: number; job_title: string }>("vs_job_posting", "job_id",
    [...new Set(conversations.flatMap(c => c.job_id ? [c.job_id] : []))], "job_id,job_title");
  return rows.map(row => {
    const conversation = conversations.find(c => c.conversation_id === row.conversation_id) ?? null;
    const target = targets.find(m => m.message_id === row.message_id && m.conversation_id === row.conversation_id);
    const item: MessageReportItem = {
      ...row,
      report_scope: row.report_scope ?? "MESSAGE",
      reporter: users.get(row.reporter_user_id) ?? null,
      reported_user: users.get(row.reported_user_id) ?? null,
      moderator: users.get(row.reviewed_by_user_id ?? 0) ?? null,
      conversation,
      job_title: jobs.find(j => j.job_id === conversation?.job_id)?.job_title ?? null,
      preview: target ? safeDecryptMessage(target.message_content, row.conversation_id)?.slice(0, 200)
        || (target.message_type === "TEXT" ? null : target.message_type) : null,
    };
    return { item, target };
  });
}

export const fetchMessageReportCountsRepo = () => countsFor("messages");
export async function fetchMessageReportsRepo(params: ReportFilters) {
  const [{ rows, total }, counts] = await Promise.all([
    reportRows<MessageRow>("messages", params), fetchMessageReportCountsRepo(),
  ]);
  return { items: (await enrich(rows)).map(entry => entry.item), total, counts };
}
export async function fetchMessageReportItemRepo(id: number) {
  const row = await readReport<MessageRow>("messages", id);
  return (await enrich([row]))[0].item;
}
export async function fetchMessageReportDetailRepo(id: number, limit = 50, offset?: number): Promise<MessageReportDetail> {
  const row = await readReport<MessageRow>("messages", id);
  const [{ item, target }] = await enrich([row]);
  const filter = { conversation_id: { _eq: row.conversation_id } };
  const total = await countRows("vs_message", "message_id", filter);
  // Start around the reported bubble even when it is far from both ends.
  // Subsequent requests page in either direction, beyond the 200-row page cap.
  let start = offset ?? 0;
  if (offset === undefined && total > limit && target) {
    const earlierId = { message_id: { _lt: target.message_id } };
    const before = await countRows("vs_message", "message_id", {
      ...filter, _or: target.created_at ? [
        { created_at: { _lt: target.created_at } },
        { created_at: { _eq: target.created_at }, ...earlierId },
        { created_at: { _null: true } },
      ] : [{ created_at: { _null: true }, ...earlierId }],
    });
    start = Math.max(0, Math.min(total - limit, before - Math.floor(limit / 2)));
  }
  const messages = await directusItems<TranscriptRow>("vs_message", {
    query: new URLSearchParams({ fields: messageFields, filter: JSON.stringify(filter),
      sort: "created_at,message_id", limit: String(limit), offset: String(start) }).toString(),
  });
  const files = await directusItemsWhereIn<{ message_id: number; file_name: string }>(
    "vs_message_attachment", "message_id", messages.map(m => m.message_id), "message_id,file_name"
  );
  const context = buildConversationContextWindow(messages, row.message_id, limit, safeDecryptMessage);
  return {
    ...item, context_offset: start, context_total: total, has_more_context: start > 0 || start + messages.length < total,
    snapshot_messages: decryptMessageReportSnapshot(row.content_snapshot, row.conversation_id),
    context_messages: context.map(m => ({
      ...m, attachments: files.filter(f => f.message_id === m.message_id).map(f => f.file_name),
    })),
  };
}

export const patchMessageReportRepo = (row: MessageRow, data: ReportUpdate) => patchReport("messages", row, data);

function targetFilter(ids: number[], row: MessageRow) {
  return {
    message_id: { _in: ids }, conversation_id: { _eq: row.conversation_id },
    sender_id: { _eq: row.reported_user_id }, is_deleted: { _eq: false },
    message_type: { _neq: "SYSTEM" },
  };
}
export async function verifyMessageTargets(ids: number[], row: MessageRow) {
  const targets = await directusItems<TranscriptRow>("vs_message", {
    query: new URLSearchParams({ fields: "message_id,conversation_id,sender_id,message_type,is_deleted",
      filter: JSON.stringify(targetFilter(ids, row)), limit: String(ids.length) }).toString(),
  });
  if (!ids.every(id => targets.some(m => m.message_id === id && m.conversation_id === row.conversation_id &&
    m.sender_id === row.reported_user_id && !m.is_deleted && m.message_type !== "SYSTEM"))) {
    throw badRequest("Select only existing messages from the reported user in this conversation.");
  }
}
export async function softDeleteMessagesRepo(ids: number[], row: MessageRow, adminId: number, now: string) {
  const updated = await directusItems<{ message_id: number; is_deleted: boolean }>("vs_message", {
    method: "PATCH", query: "fields=message_id,is_deleted",
    body: { query: { filter: targetFilter(ids, row) }, data: { is_deleted: true, deleted_at: now, deleted_by: adminId } },
  });
  if (!ids.every(id => updated.some(m => m.message_id === id && m.is_deleted))) {
    throw new HttpError(409, "Some message removals could not be confirmed.");
  }
}
