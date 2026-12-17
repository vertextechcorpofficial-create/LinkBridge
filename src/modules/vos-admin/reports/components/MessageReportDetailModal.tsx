import Link from "next/link";
import { useEffect, useRef } from "react";
import { Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { MessageReportDetail } from "../types/reports.types";
import type { useMessageReports } from "../hooks/useMessageReports";
import { MESSAGE_ACTION_META, MESSAGE_REASON_META } from "../services/reports.helpers";
import { DecisionDialog } from "./DecisionDialog";
import { dateLabel, userName } from "./ReportQueue";

export function MessageReportDetailModal({ item, queue }: {
  item: MessageReportDetail; queue: ReturnType<typeof useMessageReports>;
}) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => target.current?.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [item.report_id]);
  const more = (earlier: boolean) => (
    <Button size="sm" variant="outline" className="w-full" disabled={!!queue.opening || queue.saving}
      onClick={() => queue.loadMore(earlier)}>Load more messages ({earlier ? "earlier" : "later"})</Button>
  );
  return (
    <DecisionDialog item={item} queue={queue} actions={MESSAGE_ACTION_META} reason={MESSAGE_REASON_META[item.reason_code]}
      title={item.report_scope === "MESSAGE" ? "Chat bubble report" : "Conversation report"}>
      {({ selecting, ids, toggle }) => <>
        <div className="grid gap-2 sm:grid-cols-2">
          {([["Reporter", item.reporter, item.reporter_user_id], ["Reported user", item.reported_user, item.reported_user_id]] as const)
            .map(([label, user, id]) => (
              <div key={label} className="space-y-1 rounded-xl border p-3 text-xs">
                <p className="text-muted-foreground">{label} · #{id}</p>
                <p className="text-sm font-semibold">{userName(user, id)}</p>
                <p>{user?.user_email}</p>
                <p className="text-muted-foreground">{user?.status}</p>
                {id === item.reported_user_id && <Link className="text-primary underline" target="_blank" href="/linkbridge/admin/account-status">Account status</Link>}
              </div>
            ))}
        </div>
        <div>
          <h3 className="font-semibold">Conversation #{item.conversation_id} · {item.context_total} messages</h3>
          <p className="text-xs text-muted-foreground">{item.job_title || item.conversation?.conversation_type.replaceAll("_", " ")}</p>
        </div>
        <div className="space-y-3 rounded-xl bg-muted/40 p-3">
          {item.context_offset > 0 && more(true)}
          {item.context_messages.map(m => {
            const reported = m.sender_id === item.reported_user_id;
            const selected = selecting && ids.includes(m.message_id);
            return <div key={m.message_id} ref={m.is_reported_target ? target : null}
              className={cn("flex w-[90%] items-start gap-2 rounded-xl border bg-background p-3",
                reported ? "ml-auto bg-primary/5" : "mr-auto", m.is_reported_target && "border-amber-500 bg-amber-500/10",
                selected && "ring-2 ring-primary")}>
              {selecting && reported && !m.is_deleted && m.message_type !== "SYSTEM" &&
                <input type="checkbox" className="mt-1 size-4 shrink-0" aria-label={`Remove message #${m.message_id}`}
                  checked={selected} onChange={() => toggle(m.message_id)} />}
              <div className="min-w-0 space-y-1">
                <p className="text-xs font-semibold">
                  {userName(reported ? item.reported_user : item.reporter, m.sender_id)}
                  {m.is_reported_target && (item.report_scope === "MESSAGE" ? " · Reported message" : " · Report reference")}
                  {!!m.is_deleted && " · Deleted"}
                </p>
                <p className="whitespace-pre-wrap">{m.message_content}</p>
                {m.attachments.map((file, index) => <p key={index} className="text-xs"><Paperclip className="inline size-3" /> {file}</p>)}
                <p className="text-[11px] text-muted-foreground">{dateLabel(m.created_at)} · #{m.message_id}</p>
              </div>
            </div>;
          })}
          {item.context_offset + item.context_messages.length < item.context_total && more(false)}
        </div>
        {!!item.snapshot_messages?.length && (
          <details className="rounded-xl border bg-muted/20 p-3 text-xs">
            <summary className="cursor-pointer font-semibold">
              Captured snapshot at report time ({item.snapshot_messages.length} messages)
            </summary>
            <div className="mt-3 space-y-2">
              {item.snapshot_messages.map((m) => (
                <div key={m.message_id} className="rounded-lg border bg-background p-2.5">
                  <p className="font-semibold text-muted-foreground">
                    {userName(
                      m.sender_id === item.reported_user_id ? item.reported_user : item.reporter,
                      m.sender_id,
                    )}{" "}
                    · {dateLabel(m.created_at)} · #{m.message_id}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap wrap-anywhere">
                    {m.is_deleted ? "Message was already deleted when captured." : m.message_content || "—"}
                  </p>
                </div>
              ))}
            </div>
          </details>
        )}
      </>}
    </DecisionDialog>
  );
}
