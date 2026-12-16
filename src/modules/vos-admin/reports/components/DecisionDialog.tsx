import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { MessageReportDetail, ReviewReportDetail } from "../types/reports.types";
import { REPORT_STATUS_META } from "../services/reports.helpers";
import { dateLabel, selectStyle, StatusBadge, Tag, userName } from "./ReportQueue";

interface DecisionProps {
  item: MessageReportDetail | ReviewReportDetail;
  queue: { saving: boolean; opening: number | null; close: () => void; save: (body: object) => Promise<void> };
  title: string;
  reason: string;
  actions: Record<string, string>;
  children: (selection: { selecting: boolean; ids: number[]; toggle: (id: number) => void }) => ReactNode;
}

export function DecisionDialog({ item, queue, title, reason, actions, children }: DecisionProps) {
  const resolved = item.status === "ACTIONED" || item.status === "DISMISSED";
  const [status, setStatus] = useState(item.status);
  const [action, setAction] = useState<string>(item.resolution_action ?? "NO_ACTION");
  const [note, setNote] = useState(item.resolution_reason ?? "");
  const [confirm, setConfirm] = useState(false);
  const [ids, setIds] = useState<number[]>(() =>
    "context_messages" in item ? item.context_messages.filter(m => m.is_reported_target && !m.is_deleted &&
      m.message_type !== "SYSTEM" && m.sender_id === item.reported_user_id).map(m => m.message_id) : []
  );
  const selecting = !resolved && action === "REMOVE_MESSAGE";
  const disabled = queue.saving || !!queue.opening || (status !== "UNDER_REVIEW" && !note.trim()) ||
    (selecting && (!ids.length || ids.length > 200));
  const target = "review_id" in item ? item.company?.company_name || "this company" : userName(item.reported_user, item.reported_user_id);
  const impact: Record<string, string> = {
    WARN_USER: `Send a community guidelines warning to ${target}.`,
    SUSPEND_USER: `Suspend ${target} indefinitely and send them the reason below.`,
    REMOVE_MESSAGE: `Remove ${ids.length} selected message${ids.length === 1 ? "" : "s"} from ${target} for both participants.`,
    KEEP_PUBLISHED: `Make this review of ${target} public, including if it is currently hidden or removed.`,
    HIDE_REVIEW: `Hide this review of ${target} from the public company profile.`,
    REMOVE_REVIEW: `Mark this review of ${target} as removed. It will no longer be public.`,
  };
  function submit() {
    if (disabled) return;
    setConfirm(false);
    void queue.save({
      status, resolution_action: action, resolution_reason: note.trim(),
      ...(selecting ? { target_message_ids: ids } : {}),
    });
  }
  return (
    <Dialog open onOpenChange={open => { if (!open) queue.close(); }}>
      <DialogContent className={cn("grid h-[85dvh] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0",
        "message_id" in item ? "sm:max-w-5xl" : "sm:max-w-4xl")} showCloseButton={!queue.saving}>
        <DialogHeader className="border-b p-5 pr-12 text-left">
          <DialogTitle>{title} · #{item.report_id}</DialogTitle>
          <DialogDescription>Submitted {dateLabel(item.created_at)}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 overflow-y-auto md:grid-cols-[minmax(0,1fr)_20rem] md:overflow-hidden">
          <div className="min-w-0 space-y-4 p-5 text-sm wrap-anywhere md:overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2"><Tag>{reason}</Tag><StatusBadge status={item.status} /></div>
            <div>
              <h3 className="mb-1 font-semibold">Reporter’s explanation</h3>
              <p className="whitespace-pre-wrap text-muted-foreground">{item.report_details || "No additional details."}</p>
            </div>
            {children({ selecting, ids, toggle: id => setIds(prev => prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]) })}
          </div>
          <aside className="space-y-5 border-t bg-muted/30 p-5 text-sm wrap-anywhere md:overflow-y-auto md:border-t-0 md:border-l">
            <h3 className="text-base font-semibold">Moderation decision</h3>
            {item.reviewed_at && <p className="text-xs text-muted-foreground">
              Reviewed by {userName(item.moderator, item.reviewed_by_user_id)}<br />{dateLabel(item.reviewed_at)}
            </p>}
            <fieldset className="space-y-4" disabled={resolved || queue.saving}>
              <label className="grid gap-1.5 font-medium">Report status
                <select className={selectStyle} value={status} onChange={e => {
                  setStatus(e.target.value as typeof status);
                  if (e.target.value !== "ACTIONED") setAction("NO_ACTION");
                }}>
                  {(["UNDER_REVIEW", "DISMISSED", "ACTIONED"] as const).map(key =>
                    <option key={key} value={key}>{REPORT_STATUS_META[key]}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 font-medium">Resolution action
                <select className={selectStyle} value={action} onChange={e => {
                  setAction(e.target.value);
                  if (e.target.value !== "NO_ACTION") setStatus("ACTIONED");
                }}>
                  {Object.entries(actions).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
              {selecting && <p className="text-xs">{ids.length} selected. Choose up to 200 messages in the conversation.</p>}
              <label className="grid gap-1.5 font-medium">Resolution reason {status === "UNDER_REVIEW" && "(optional)"}
                <Textarea className="min-h-32 bg-background font-normal" value={note} maxLength={500}
                  required={status !== "UNDER_REVIEW"} onChange={e => setNote(e.target.value)} />
                <span className="text-right text-xs text-muted-foreground">{note.length}/500</span>
              </label>
              {action === "SUSPEND_USER" && <p className="text-xs font-medium text-destructive">The suspended user will see this reason. Omit private information.</p>}
            </fieldset>
            {!resolved && <Button className="w-full" disabled={disabled}
              onClick={() => action === "NO_ACTION" ? submit() : setConfirm(true)}>
              {queue.saving ? "Saving…" : action === "NO_ACTION" ? "Save decision" : "Review decision"}
            </Button>}
            <Button variant="outline" className="w-full" disabled={queue.saving} onClick={queue.close}>Close</Button>
          </aside>
        </div>
        <Dialog open={confirm} onOpenChange={setConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{actions[action]}?</DialogTitle>
              <DialogDescription className="wrap-anywhere">{impact[action]} This will close report #{item.report_id}.</DialogDescription>
            </DialogHeader>
            <p className="max-h-[35dvh] overflow-y-auto rounded-lg bg-muted p-3 text-sm whitespace-pre-wrap wrap-anywhere">{note}</p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirm(false)}>Cancel</Button>
              <Button variant={action === "KEEP_PUBLISHED" ? "default" : "destructive"} disabled={disabled} onClick={submit}>
                {actions[action]}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
