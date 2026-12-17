import { count, lookup, all, ensure, get, list, now, one, patch, scan, type Row } from "./repo";
import { enabled } from "./config";
export async function notify(
  key: string,
  user: number | null,
  kind: string,
  title: string,
  message: string,
  case_id: number | null = null,
  operation_id: number | null = null,
  url?: string,
) {
  if (!user) return;
  await ensure(
    "outbox",
    { delivery_key: [key, user, kind].join(":") },
    {
      recipient_id: user,
      kind,
      operation_id,
      case_id,
      payload: { title, message, url },
      status: "QUEUED",
      attempts: 0,
    },
  );
}
export async function alertAdmins(key: string, message: string, id: number | null, exclude?: number) {
  for (const a of await scan("vs_user", { role_id: 3 }, "user_id", "user_id"))
    if (Number(a.user_id) !== exclude)
      await notify(
        key,
        Number(a.user_id),
        "ADMIN",
        "Trust & Safety",
        message,
        id,
        null,
        "/linkbridge/admin/reports" + (id ? "?case=" + id : ""),
      );
}
export async function deliver() {
  for (const item of await list(
    "outbox",
    { status: "QUEUED", _or: [{ next_attempt_at: { _null: true } }, { next_attempt_at: { _lte: now() } }] },
    "id",
    100,
  )) {
    try {
      if (item.operation_id && (await get("operation", item.operation_id)).status !== "COMPLETED") continue;
      if (item.kind === "SCAM") {
        const original = await one("action", { operation_id: item.operation_id });
        if (!original) throw Error("Missing enforcement");
        if (await one("action", { reverses_id: original.id })) {
          await patch("outbox", item.id, { status: "CANCELLED" });
          continue;
        }
      }
      const { title, message } = item.payload;
      let url = item.payload.url;
      if (!url && item.case_id && ["RESOLUTION", "RECEIVED"].includes(item.kind)) {
        const report = await one("report", { case_id: item.case_id, reporter_id: item.recipient_id, ready: 1 });
        const recipient = await lookup("vs_user", { user_id: item.recipient_id }, "role_id");
        const portal =
          Number(recipient?.role_id) === 2
            ? "client"
            : Number(recipient?.role_id) === 4
              ? "school-admin"
              : "freelancer";
        if (report) url = "/linkbridge/" + portal + "/reports?id=" + report.id;
      }
      await ensure(
        "notice",
        { delivery_key: item.delivery_key },
        {
          recipient_id: item.recipient_id,
          operation_id: item.operation_id,
          kind: item.kind,
          title: String(title),
          message: String(message),
          url: url ? String(url) : null,
          is_read: false,
        },
      );
      await patch("outbox", item.id, { status: "DELIVERED", delivered_at: now() });
    } catch {
      await patch("outbox", item.id, {
        attempts: item.attempts + 1,
        next_attempt_at: now([15, 60, 300, 900, 3600][item.attempts] || 3600),
        status: item.attempts >= 5 ? "FAILED" : "QUEUED",
      });
    }
  }
}
export async function unreadSafety(user: number) {
  return enabled() ? count("notice", { recipient_id: user, is_read: 0 }) : 0;
}
export async function notices(user: number, unread = false, limit = 50) {
  if (!enabled()) return [];
  return (await list("notice", { recipient_id: user, ...(unread ? { is_read: 0 } : {}) }, "-id", limit)).map(
    (n) => ({
      notification_id: -n.id,
      event_id: -n.id,
      user_id: user,
      is_read: !!n.is_read,
      category: "System Activity",
      title: n.title,
      message: n.message,
      action_url: n.url,
      created_at: n.created_at,
      source: "safety",
    }),
  );
}
export async function markNotices(user: number, id?: number, read = true) {
  if (!enabled()) return;
  const items = await all("notice", { recipient_id: user, ...(id ? { id: Math.abs(id) } : { is_read: 0 }) }, "id");
  for (const n of items) await patch("notice", n.id, { is_read: read, read_at: read ? now() : null });
}
export function combine(items: Row[], added: Row[], limit: number, offset = 0) {
  return [...added, ...items]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(offset, offset + limit);
}
