import { useMemo, useState, type ReactNode } from "react";
import { Globe, LockKeyhole, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  ContentReportDetail,
  MessageReportDetail,
  ReviewDecision,
  ReviewReportDetail,
} from "../types/reports.types";
import {
  REPORT_STATUS_META,
  REVIEW_DECISION_META,
  defaultAdminResponseFor,
} from "../services/reports.helpers";
import { formatReportReference, reportRefPrefixForContent } from "../services/report-catalog";
import { useResponseTemplates } from "../hooks/useResponseTemplates";
import { dateLabel, StatusBadge, Tag, userName } from "./ReportQueue";

interface DecisionProps {
  item: MessageReportDetail | ReviewReportDetail | ContentReportDetail;
  queue: { saving: boolean; opening: number | null; close: () => void; save: (body: object) => Promise<void> };
  title: string;
  reason: string;
  actions: Record<string, string>;
  children: (selection: { selecting: boolean; ids: number[]; toggle: (id: number) => void }) => ReactNode;
}

export function DecisionDialog({ item, queue, title, reason, actions, children }: DecisionProps) {
  const { activeTemplates } = useResponseTemplates();
  const resolved = item.status === "ACTIONED" || item.status === "DISMISSED";
  const reportRef =
    "target_type" in item
      ? formatReportReference(item.reference_no, reportRefPrefixForContent(item.target_type), item.report_id)
      : "message_id" in item
        ? formatReportReference(
            item.reference_no,
            item.report_scope === "CONVERSATION" ? "CNV" : "MSG",
            item.report_id,
          )
        : formatReportReference(item.reference_no, "REV", item.report_id);

  const controlsDisabled = resolved || queue.saving;

  const reviewDecisionOptions = useMemo(
    () =>
      (Object.entries(REVIEW_DECISION_META) as [ReviewDecision, string][]).map(([value, label]) => ({
        value,
        label,
      })),
    [],
  );

  const actionOptions = useMemo(
    () => Object.entries(actions).map(([value, label]) => ({ value, label })),
    [actions],
  );

  const templateOptions = useMemo(
    () =>
      activeTemplates.map((tpl) => ({
        value: String(tpl.template_id),
        label: tpl.title,
      })),
    [activeTemplates],
  );
  const [status, setStatus] = useState(item.status === "PENDING" ? "UNDER_REVIEW" : item.status);
  const [reviewDecision, setReviewDecision] = useState<ReviewDecision | "">(item.review_decision ?? "");
  const [action, setAction] = useState<string>(item.resolution_action ?? "NO_ACTION");
  const [adminResponse, setAdminResponse] = useState(item.admin_response ?? "");
  const [note, setNote] = useState(item.resolution_reason ?? "");
  const [templateId, setTemplateId] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [ids, setIds] = useState<number[]>(() =>
    "context_messages" in item
      ? item.context_messages
          .filter(
            (m) =>
              m.is_reported_target &&
              !m.is_deleted &&
              m.message_type !== "SYSTEM" &&
              m.sender_id === item.reported_user_id,
          )
          .map((m) => m.message_id)
      : [],
  );

  const selecting = !resolved && action === "REMOVE_MESSAGE";
  const isResolving = status === "ACTIONED" || status === "DISMISSED";
  const disabled =
    queue.saving ||
    !!queue.opening ||
    (isResolving && (!note.trim() || !adminResponse.trim() || !reviewDecision)) ||
    (selecting && (!ids.length || ids.length > 200));

  const target =
    "target_title" in item
      ? item.target_title
      : "review_id" in item
        ? item.company?.company_name || "this company"
        : userName(item.reported_user, item.reported_user_id);

  const impact: Record<string, string> = {
    WARN_USER: `Send a formal Trust & Safety warning regarding ${target}.`,
    RESTRICT_USER: `Place account restrictions (publishing jobs & direct messaging) on the account associated with ${target}.`,
    SUSPEND_USER: `Suspend the account associated with ${target} indefinitely.`,
    BAN_USER: `Permanently block the account associated with ${target}.`,
    CLOSE_JOB: `Immediately close job posting "${target}" so it is removed from active job listings.`,
    HIDE_COMPANY: `Hide "${target}" from public company listings (is_public = 0).`,
    SUSPEND_COMPANY: `Suspend "${target}", hide its profile, and close all of its active job postings.`,
    REMOVE_MESSAGE: `Remove ${ids.length} selected message${ids.length === 1 ? "" : "s"} from ${target} for both participants.`,
    KEEP_PUBLISHED: `Make this review of ${target} public, including if it is currently hidden or removed.`,
    HIDE_REVIEW: `Hide this review of ${target} from the public company profile.`,
    REMOVE_REVIEW: `Mark this review of ${target} as removed. It will no longer be public.`,
  };

  function applyTemplate(id: string) {
    setTemplateId(id);
    const tpl = activeTemplates.find((t) => String(t.template_id) === id || t.template_key === id);
    if (!tpl) return;
    setAdminResponse(tpl.body);
    setReviewDecision(tpl.suggested_decision);
    if (tpl.suggested_status === "DISMISSED") {
      setStatus("DISMISSED");
      setAction("NO_ACTION");
    } else if (status !== "ACTIONED") {
      setStatus("ACTIONED");
    }
  }

  function handleStatusChange(nextStatus: "UNDER_REVIEW" | "DISMISSED" | "ACTIONED") {
    setStatus(nextStatus);
    if (nextStatus !== "ACTIONED") setAction("NO_ACTION");
    if (nextStatus === "DISMISSED") {
      const nextDecision = reviewDecision && reviewDecision !== "VALID" ? reviewDecision : "INVALID";
      setReviewDecision(nextDecision);
      if (!adminResponse.trim()) {
        setAdminResponse(defaultAdminResponseFor(nextStatus, "NO_ACTION", nextDecision, activeTemplates));
      }
    } else if (nextStatus === "ACTIONED") {
      setReviewDecision("VALID");
      if (!adminResponse.trim()) {
        setAdminResponse(defaultAdminResponseFor(nextStatus, action, "VALID", activeTemplates));
      }
    }
  }

  function handleActionChange(nextAction: string) {
    setAction(nextAction);
    if (nextAction !== "NO_ACTION") {
      setStatus("ACTIONED");
      setReviewDecision("VALID");
      if (!adminResponse.trim() || templateId) {
        setAdminResponse(defaultAdminResponseFor("ACTIONED", nextAction, "VALID", activeTemplates));
      }
    }
  }

  function submit() {
    if (disabled) return;
    setConfirm(false);
    void queue.save({
      status,
      review_decision: reviewDecision || null,
      resolution_action: action,
      admin_response: adminResponse.trim() || null,
      resolution_reason: note.trim() || null,
      ...(selecting ? { target_message_ids: ids } : {}),
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) queue.close();
      }}
    >
      <DialogContent
        className="grid h-[90dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:h-[88dvh] sm:max-w-6xl lg:max-w-7xl"
        showCloseButton={!queue.saving}
      >
        <DialogHeader className="border-b p-4 pr-12 text-left sm:p-5 sm:pr-12">
          <DialogTitle className="wrap-anywhere">
            {title} · <span className="font-mono text-base font-semibold">{reportRef}</span>
          </DialogTitle>
          <DialogDescription>Submitted {dateLabel(item.created_at)}</DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 overflow-y-auto md:grid-cols-[minmax(0,1fr)_26rem] lg:grid-cols-[minmax(0,1fr)_28rem] md:overflow-hidden">
          <div className="min-w-0 space-y-4 p-4 text-sm wrap-anywhere sm:p-5 md:overflow-y-auto">
            <div className="flex flex-wrap items-center gap-2">
              <Tag>{reason}</Tag>
              <StatusBadge status={item.status} />
              {item.review_decision && <Tag>{REVIEW_DECISION_META[item.review_decision]}</Tag>}
            </div>

            <div className="rounded-xl border bg-muted/20 p-3.5">
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Reporter&apos;s explanation
              </h3>
              <p className="whitespace-pre-wrap text-sm text-foreground">
                {item.report_details || "No additional details were provided."}
              </p>
            </div>

            {children({
              selecting,
              ids,
              toggle: (id) =>
                setIds((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id])),
            })}
          </div>

          <aside className="min-w-0 space-y-4 border-t bg-muted/30 p-4 text-sm wrap-anywhere sm:p-5 md:overflow-y-auto md:border-t-0 md:border-l">
            <div>
              <h3 className="text-base font-semibold">Moderation decision</h3>
              {item.reviewed_at && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Reviewed by {userName(item.moderator, item.reviewed_by_user_id)}
                  <br />
                  {dateLabel(item.reviewed_at)}
                </p>
              )}
            </div>

            <fieldset className="space-y-3.5" disabled={controlsDisabled}>
              <div className="grid gap-1.5 text-xs font-semibold">
                <span>Report status</span>
                <Select
                  value={status}
                  disabled={controlsDisabled}
                  onValueChange={(value) =>
                    handleStatusChange(value as "UNDER_REVIEW" | "DISMISSED" | "ACTIONED")
                  }
                >
                  <SelectTrigger className="w-full bg-background font-normal" aria-label="Report status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {(["UNDER_REVIEW", "ACTIONED", "DISMISSED"] as const).map((key) => (
                      <SelectItem key={key} value={key}>
                        {REPORT_STATUS_META[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid gap-1.5 text-xs font-semibold">
                <span>
                  Review decision {isResolving && <span className="text-destructive">*</span>}
                </span>
                <SearchableSelect
                  options={reviewDecisionOptions}
                  value={reviewDecision}
                  disabled={controlsDisabled}
                  ariaLabel="Review decision"
                  placeholder="Select review decision…"
                  searchPlaceholder="Search review decision…"
                  triggerClassName="bg-background font-normal"
                  onValueChange={(val) => {
                    const next = val as ReviewDecision;
                    setReviewDecision(next);
                    if (next && !adminResponse.trim()) {
                      setAdminResponse(defaultAdminResponseFor(status, action, next, activeTemplates));
                    }
                  }}
                />
              </div>

              <div className="grid gap-1.5 text-xs font-semibold">
                <span>Action taken</span>
                <SearchableSelect
                  options={actionOptions}
                  value={action}
                  disabled={controlsDisabled}
                  ariaLabel="Action taken"
                  placeholder="Select action…"
                  searchPlaceholder="Search action taken…"
                  triggerClassName="bg-background font-normal"
                  onValueChange={(val) => handleActionChange(val)}
                />
              </div>

              {selecting && (
                <p className="text-xs text-muted-foreground">
                  {ids.length} selected. Choose up to 200 messages in the conversation.
                </p>
              )}

              {!resolved && (
                <div className="grid gap-1.5 text-xs font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="size-3.5 text-primary" /> Response template
                  </span>
                  <SearchableSelect
                    options={templateOptions}
                    value={templateId}
                    disabled={controlsDisabled || templateOptions.length === 0}
                    ariaLabel="Response template"
                    placeholder={
                      templateOptions.length > 0
                        ? "Insert a response template…"
                        : "No response templates configured"
                    }
                    searchPlaceholder="Search response templates…"
                    triggerClassName="bg-background font-normal"
                    onValueChange={(val) => applyTemplate(val)}
                  />
                </div>
              )}

              <label className="grid gap-1.5 text-xs font-semibold">
                <span className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Globe className="size-3.5 text-sky-600 dark:text-sky-400" />
                    Admin response {isResolving ? "*" : "(optional)"}
                  </span>
                  <span className="rounded-full bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-700 dark:text-sky-300">
                    Visible to reporter
                  </span>
                </span>
                <Textarea
                  className="min-h-28 bg-background text-xs font-normal leading-relaxed"
                  value={adminResponse}
                  maxLength={1500}
                  required={isResolving}
                  placeholder="Public investigation outcome shown to the reporter on the My Reports page…"
                  onChange={(e) => setAdminResponse(e.target.value)}
                />
                <span className="text-right text-[11px] font-normal text-muted-foreground">
                  {adminResponse.length}/1500
                </span>
              </label>

              <label className="grid gap-1.5 text-xs font-semibold">
                <span className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <LockKeyhole className="size-3.5 text-amber-600 dark:text-amber-400" />
                    Internal remarks {isResolving ? "*" : "(optional)"}
                  </span>
                  <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                    Visible to Reviewer
                  </span>
                </span>
                <Textarea
                  className="min-h-20 bg-background text-xs font-normal leading-relaxed"
                  value={note}
                  maxLength={500}
                  required={isResolving}
                  placeholder="Confidential investigation notes for admin audit records (never shared with the reporter)…"
                  onChange={(e) => setNote(e.target.value)}
                />
                <span className="text-right text-[11px] font-normal text-muted-foreground">
                  {note.length}/500
                </span>
              </label>
            </fieldset>

            {!resolved && (
              <Button
                className="w-full"
                disabled={disabled}
                onClick={() => (action === "NO_ACTION" ? submit() : setConfirm(true))}
              >
                {queue.saving ? "Saving…" : action === "NO_ACTION" ? "Save decision" : "Review decision"}
              </Button>
            )}
            <Button variant="outline" className="w-full" disabled={queue.saving} onClick={queue.close}>
              Close
            </Button>
          </aside>
        </div>

        <Dialog open={confirm} onOpenChange={setConfirm}>
          <DialogContent className="w-[calc(100vw-1.5rem)] sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{actions[action]}?</DialogTitle>
              <DialogDescription className="wrap-anywhere">
                {impact[action]} This will resolve report {reportRef}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 text-xs">
              {adminResponse.trim() && (
                <div className="space-y-1">
                  <p className="font-semibold text-muted-foreground">
                    Admin response (visible to reporter)
                  </p>
                  <p className="max-h-36 overflow-y-auto rounded-lg border bg-sky-500/5 p-3 whitespace-pre-wrap wrap-anywhere text-foreground">
                    {adminResponse}
                  </p>
                </div>
              )}
              <div className="space-y-1">
                <p className="font-semibold text-muted-foreground">
                  Internal remarks (confidential)
                </p>
                <p className="max-h-28 overflow-y-auto rounded-lg bg-muted p-3 whitespace-pre-wrap wrap-anywhere text-foreground">
                  {note}
                </p>
              </div>
            </div>
            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant={action === "KEEP_PUBLISHED" ? "default" : "destructive"}
                className="w-full sm:w-auto"
                disabled={disabled}
                onClick={submit}
              >
                {actions[action]}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </DialogContent>
    </Dialog>
  );
}
