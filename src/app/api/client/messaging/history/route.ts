import { safeDecryptMessage } from "@/lib/message-encryption";
import { directusItems, directusItemsWhereIn } from "@/lib/server/directus";
import { badRequest, readBody, toId, withRoute } from "@/lib/server/route";

export const runtime = "nodejs";

type Row = {
  message_id: number;
  conversation_id: number;
  message_content: string | null;
  created_at: string;
  is_deleted: boolean;
};

// Only decrypt a bounded page of the caller's conversations. Search must
// never open other threads or mark a message as read.
export const POST = withRoute(async ({ req, session }) => {
  const body = await readBody(req);
  const term = typeof body.query === "string" ? body.query.trim().toLowerCase() : "";
  const before = toId(body.before);
  if (term.length < 2 || term.length > 100 || (body.before != null && !before)) {
    throw badRequest("Enter between 2 and 100 characters.");
  }
  const threads = await directusItems<{ conversation_id: number }>("vs_conversation", {
    query: `filter[client_id][_eq]=${Number(session.userId)}&filter[status][_neq]=BLOCKED&filter[archived_by_client][_eq]=${body.archived === true}&fields=conversation_id&limit=-1`,
  });
  const size = 300;
  const rows = await directusItemsWhereIn<Row>(
    "vs_message", "conversation_id", threads.map((thread) => thread.conversation_id),
    "message_id,conversation_id,message_content,created_at,is_deleted",
    { extra: `filter[message_type][_neq]=SYSTEM&sort[]=-message_id&limit=${size}${before ? "&filter[message_id][_lt]=" + before : ""}` }
  );
  // Each batch is sorted separately. Page the merged order with a strict cursor.
  const page = rows.sort((a, b) => b.message_id - a.message_id).slice(0, size);
  const results = [];
  for (const row of page) {
    if (row.is_deleted || !row.message_content) continue;
    const text = safeDecryptMessage(row.message_content, row.conversation_id);
    if (!text) continue;
    const index = text.toLowerCase().indexOf(term);
    if (index < 0) continue;
    const start = Math.max(0, index - 42);
    const end = index + term.length + 64;
    results.push({
      id: row.message_id, conversationId: row.conversation_id, date: row.created_at,
      excerpt: (start ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : ""),
    });
    if (results.length === 30) return { results, before: row.message_id };
  }
  return { results, before: page.length === size ? page[page.length - 1].message_id : null };
}, { auth: "client", rateLimit: { scope: "client-inbox-search", limit: 60, windowMs: 60000 } });
