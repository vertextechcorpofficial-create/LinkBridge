"use client";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { refreshPending } from "@/modules/vos-admin/reports/hooks/useReportsPending";
import { useEffectEvent, useEffect, useState, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Clock3,
  SlidersHorizontal,
  Search,
  RefreshCw,
  Flag,
  ShieldAlert,
  ShieldCheck,
  BriefcaseBusiness,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, box, date, inputStyle, Media, useData } from "./client";
import { available, decisions, explain, level, reasons, statuses, targets, terminal } from "./policy";
import type { detail, metrics, queue } from "./server/queries";
import type { Tables } from "./schema";
const root = "vos-admin/reports/";
type CaseDetail = Awaited<ReturnType<typeof detail>>;
type Metrics = Awaited<ReturnType<typeof metrics>> & { user: number; manual: boolean };
const badge = ["", "bg-sky-100 text-sky-900", "bg-amber-100 text-amber-900", "bg-red-100 text-red-900"];
function Severity({ value }: { value: number }) {
  return (
    <span className={"inline-block px-2.5 py-1 rounded-full text-xs font-medium " + badge[value]}>
      {level[value]}
    </span>
  );
}
const views = {
  open: "All unresolved",
  mine: "My cases",
  free: "Unassigned",
  ESCALATED: "Escalated",
  AWAITING_EDIT: "Awaiting edit",
  appeals: "Appeals",
  all: "History",
};
type ArchivePage = Awaited<ReturnType<typeof import("./server/archive-queue").archiveQueue>>;
type LivePage = Awaited<ReturnType<typeof queue>>;
type Existing = { revision: number; opening: boolean; open: (type: string, id: number) => void };
const filterLabels: Record<string, string> = {
  target_type: "Types",
  severity: "Severities",
  status: "Statuses",
  source: "Sources",
  reason: "Reasons",
};
const kindLabels: Record<string, string> = {
  JOB: "Job",
  COMPANY: "Company",
  PROFILE: "Profile",
  MESSAGE: "Message",
  CONVERSATION: "Conversation",
  REVIEW: "Company review",
};
function QueueSearch({ value, change }: { value: string; change: (term: string) => void }) {
  const [term, set] = useState(value);
  const apply = useEffectEvent(change);
  useEffect(() => {
    if (term === value) return;
    const timer = setTimeout(() => apply(term), 350);
    return () => clearTimeout(timer);
  }, [term, value]);
  return (
    <div className="relative flex-1 min-w-48">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground size-4" />
      <input
        type="search"
        className={inputStyle + " w-full h-9 pl-9"}
        aria-label="Search cases"
        placeholder="Search by case, content or reason"
        value={term}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") change(term);
        }}
      />
    </div>
  );
}
export function Workspace({ existing }: { existing?: Existing } = {}) {
  const params = useSearchParams(),
    router = useRouter();
  const [tick, refresh] = useState(0);
  const { data: m, error } = useData<Metrics>(existing ? "" : root + "metrics", tick);
  const id = Number(params.get("case")),
    view = params.get("view") || "open";
  const query = new URLSearchParams(params);
  query.delete("case");
  const { data: q, error: err } = useData<LivePage | ArchivePage>(
    root + "cases?" + query,
    tick + (existing?.revision || 0),
  );
  const archive = q && "metrics" in q ? q.metrics : undefined;
  function change(k: string, v: string) {
    const next = new URLSearchParams(k === "view" ? "" : params.toString());
    if (k !== "page" && k !== "case") next.delete("page");
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace("?" + next.toString(), { scroll: false });
  }
  const cards = [
    [
      "open",
      "Open cases",
      m?.pending ?? archive?.pending,
      Flag,
      "bg-blue-500/10 text-blue-700 dark:text-blue-300",
    ],
    [
      "high",
      "High severity",
      m?.high ?? archive?.high,
      ShieldAlert,
      "bg-red-500/10 text-red-600 dark:text-red-300",
    ],
    existing
      ? ([
          "reviewing",
          "Under review",
          archive?.reviewing,
          Clock3,
          "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        ] as const)
      : ([
          "quarantined",
          "Quarantined jobs",
          m?.quarantined,
          BriefcaseBusiness,
          "bg-amber-500/10 text-amber-700 dark:text-amber-300",
        ] as const),
    [
      "resolved",
      "Resolved today",
      m?.resolved ?? archive?.resolved,
      ShieldCheck,
      "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    ],
  ] as const;
  const types = existing ? targets.slice(3) : targets;
  const labels = new Map(types.flatMap((t) => reasons(t).map((r) => [r.value, r.label] as const)));
  if (!existing) labels.set("SCREENING", "Job screening");
  const options: Record<string, readonly string[]> = {
    target_type: types,
    severity: ["3", "2", "1"],
    status: existing ? ["OPEN", "UNDER_REVIEW", "ACTION_TAKEN", "DISMISSED"] : statuses,
    ...(existing ? {} : { source: ["USER", "AI", "BOTH"] }),
    reason: [...labels.keys()],
  };
  const shortcuts = existing ? { open: "All unresolved", reviewing: "Under review", all: "History" } : views;
  const [advanced, showFilters] = useState(false);
  const open = (c: LivePage["items"][number] | ArchivePage["items"][number]) => {
    if (existing) {
      if (!existing.opening) existing.open(c.target_type, c.id);
    } else change("case", String(c.id));
  };
  const active = ["from", "to", "assignee_id"].some((k) => params.has(k));
  return (
    <main className="min-h-0 w-full min-w-0 max-w-[1600px] mx-auto space-y-5 overflow-y-auto p-4 md:p-8 text-sm">
      <header className="flex justify-between gap-3 items-center border-b pb-5 flex-wrap">
        <div className="flex gap-3 items-center">
          <Flag className="size-11 shrink-0 rounded-2xl border border-primary/20 bg-primary/10 p-2.5 text-primary" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Trust &amp; Safety</h1>
            <p className="text-muted-foreground mt-1">
              {existing
                ? "Investigate reported messages, conversations and company reviews."
                : "Investigate reports, review evidence and manage platform safety."}
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="rounded-full"
          onClick={() => {
            refresh((t) => t + 1);
            void refreshPending();
          }}
        >
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </header>
      {(error || err) && (
        <p role="alert" className="text-destructive">
          {error || err}
        </p>
      )}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(([key, label, value, Icon, color]) => (
          <button
            key={key}
            aria-pressed={view === key}
            onClick={() => change("view", key)}
            className={
              "rounded-2xl border bg-card p-4 text-left shadow-xs transition-colors hover:border-primary/60 " +
              (view === key ? "border-primary/60 ring-1 ring-primary/20" : "")
            }
          >
            <Icon className={"float-right rounded-xl size-9 p-2 " + color} />
            <span className="text-muted-foreground text-xs sm:text-sm font-medium">{label}</span>
            <strong className="block text-3xl tabular-nums tracking-tight mt-2">{value ?? "—"}</strong>
          </button>
        ))}
      </div>
      <section className="rounded-2xl bg-card border shadow-xs overflow-hidden" aria-label="Priority queue">
        <div className="p-4 space-y-4">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h2 className="text-base font-semibold">
              Priority queue <span className="ml-1 text-sm text-muted-foreground font-normal">{q?.total}</span>
            </h2>
            <div className="flex gap-1.5 flex-wrap">
              {Object.entries(shortcuts).map(([key, label]) => (
                <Button
                  size="sm"
                  key={key}
                  className="rounded-full"
                  aria-pressed={view === key}
                  variant={view === key ? "default" : "ghost"}
                  onClick={() => change("view", key)}
                >
                  {label}
                  {key === "appeals" ? " (" + (m?.appeals || 0) + ")" : ""}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <QueueSearch
              key={params.get("q") || ""}
              value={params.get("q") || ""}
              change={(v) => change("q", v)}
            />
            {Object.entries(options).map(([k, items]) => {
              const title = "All " + filterLabels[k].toLowerCase();
              return (
                <SearchableSelect
                  key={k}
                  ariaLabel={filterLabels[k]}
                  placeholder={title}
                  className="w-auto max-w-52 flex-1 sm:flex-none h-9"
                  options={[
                    { value: "ALL", label: title },
                    ...items.map((v) => ({
                      value: v,
                      label:
                        k === "reason"
                          ? labels.get(v) || explain(v)
                          : kindLabels[v] || level[Number(v)] || (v === "AI" ? "AI" : explain(v)),
                    })),
                  ]}
                  value={params.get(k) || "ALL"}
                  onValueChange={(v) => change(k, v === "ALL" ? "" : v)}
                />
              );
            })}
            <Button
              variant={active ? "secondary" : "outline"}
              aria-expanded={advanced}
              onClick={() => showFilters(!advanced)}
            >
              <SlidersHorizontal className="size-4" />
              Filters
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                change("view", "");
                showFilters(false);
              }}
            >
              Reset
            </Button>
          </div>
          {advanced && (
            <div className="flex flex-wrap gap-3 items-center">
              {!existing && (
                <input
                  type="number"
                  key={params.get("assignee_id") || "admin"}
                  aria-label="Assigned administrator ID"
                  className={inputStyle + " w-32"}
                  placeholder="Admin ID"
                  defaultValue={params.get("assignee_id") || ""}
                  onBlur={(e) => change("assignee_id", e.target.value)}
                />
              )}
              {["from", "to"].map((k) => (
                <label key={k} className="text-xs">
                  {explain(k)}{" "}
                  <input
                    type="date"
                    className={inputStyle}
                    value={params.get(k) || ""}
                    onChange={(e) => change(k, e.target.value)}
                  />
                </label>
              ))}
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left whitespace-nowrap">
            <thead className="bg-muted/60 text-muted-foreground text-xs border-y">
              <tr>
                {[
                  "Severity",
                  "Case",
                  "Reported content",
                  "Type",
                  ...(existing ? [] : ["Source", "Reporters"]),
                  "Status",
                  "Submitted",
                  "Action",
                ].map((v) => (
                  <th key={v} className="px-4 py-3 font-semibold">
                    {v}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {q?.items.map((c) => {
                const ref = "reference" in c ? c.reference : String(c.id);
                const done = terminal(c.status);
                return (
                  <tr key={ref} className="hover:bg-muted/40 cursor-pointer" onClick={() => open(c)}>
                    <td className="p-4">
                      <Severity value={c.severity} />
                      {!!c.severity_review && " Reassess"}
                    </td>
                    <td className="p-4 text-muted-foreground font-mono text-xs">#{ref}</td>
                    <td className="px-4 py-3 max-w-xs">
                      <div className="truncate font-medium">{c.title}</div>
                      <small className="block truncate mt-0.5 text-muted-foreground">
                        {labels.get(c.reason_code || "") || explain(c.reason_code || "Other")}
                      </small>
                    </td>
                    <td className="p-4">{kindLabels[c.target_type] || explain(c.target_type)}</td>
                    {!existing && (
                      <>
                        <td className="p-4 text-xs">{c.source}</td>
                        <td className="p-4 tabular-nums">{c.reporter_count}</td>
                      </>
                    )}
                    <td className="p-4">
                      <span
                        className={
                          "rounded-full text-xs font-medium px-2.5 py-1 " +
                          (c.status === "UNDER_REVIEW"
                            ? "bg-blue-500/10 text-blue-700 dark:text-blue-300"
                            : done
                              ? "bg-muted text-muted-foreground"
                              : "bg-amber-500/10 text-amber-800 dark:text-amber-200")
                        }
                      >
                        {c.processing ? "Processing action" : explain(c.status)}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground text-xs">{date(c.created_at)}</td>
                    <td className="p-4">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={existing?.opening}
                        aria-label={(done ? "View" : "Review") + " case " + ref}
                        onClick={(e) => {
                          e.stopPropagation();
                          open(c);
                        }}
                      >
                        {done ? "View" : "Review"}
                        <ChevronRight className="size-3.5" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!q?.items.length && (
          <div role="status" className="text-center py-14 text-muted-foreground">
            {q ? "No cases match these filters." : err || "Loading cases…"}
          </div>
        )}
        {q && (
          <div className="flex gap-2 items-center border-t px-4 py-3 text-xs text-muted-foreground">
            <span className="mr-auto">
              {q.total
                ? "Showing " + ((q.page - 1) * 20 + 1) + "–" + Math.min(q.total, q.page * 20) + " of " + q.total
                : "No cases"}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={q.page <= 1}
              onClick={() => change("page", String(q.page - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={q.page * 20 >= q.total}
              onClick={() => change("page", String(q.page + 1))}
            >
              Next
            </Button>
          </div>
        )}
      </section>
      {m && (
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">
            Worker heartbeat {date(m.heartbeat)} · {m.failed} failed operations · {m.deliveryFailures} delivery
            failures
          </summary>
          <p className="mt-2">
            {m.pendingOps} pending · {m.screeningFailureRate}% screening failures today · Oldest pending{" "}
            {date(m.oldest)} · {m.unassigned} unassigned high cases · {m.overdue} overdue corrections · Manual
            enforcement {m.manual ? "enabled" : "paused"} · {m.reversals} screening holds reversed
          </p>
          {m.issues.map((op) => (
            <Operation key={op.id} op={op} refresh={() => refresh((v) => v + 1)} />
          ))}
        </details>
      )}
      {id > 0 && m && (
        <Investigation
          key={id}
          id={id}
          admin={m.user}
          close={() => change("case", "")}
          changed={() => refresh((v) => v + 1)}
        />
      )}
    </main>
  );
}
type Row = Record<string, unknown>;
function Comparison({ before, after }: { before: Row; after: Row }) {
  return (
    <div className="grid grid-cols-2 gap-2 text-xs">
      {Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).map((k) => (
        <div key={k} className="col-span-2 grid grid-cols-2 gap-2 border-t pt-2">
          <strong className="col-span-2">{explain(k)}</strong>
          {[before, after].map((v, i) => (
            <div
              key={i}
              className={
                "p-2 break-words whitespace-pre-wrap rounded " +
                (JSON.stringify(before[k]) !== JSON.stringify(after[k])
                  ? i
                    ? "bg-emerald-500/10"
                    : "bg-red-500/10"
                  : "bg-muted/50")
              }
            >
              {typeof v[k] === "string" ? v[k] : JSON.stringify(v[k], null, 2) || "—"}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
function Investigation({
  id,
  admin,
  close,
  changed,
}: {
  id: number;
  admin: number;
  close: () => void;
  changed: () => void;
}) {
  const [tick, set] = useState(0),
    [expand, show] = useState(""),
    [busy, wait] = useState(false);
  const path = root + "cases/" + id;
  const { data: d, error } = useData<CaseDetail>(
    path + (expand ? "?expand=" + encodeURIComponent(expand) : ""),
    tick,
  );
  const [kind, choose] = useState(""),
    [remarks, note] = useState(""),
    [explanation, write] = useState(""),
    [reason, setReason] = useState<string>(decisions[0]);
  const [choice, pick] = useState<number>(),
    [selected, select] = useState(""),
    [decision, decide] = useState("UPHELD");
  const c = d?.item;
  const pending = d?.ops.find((op) => !["COMPLETED", "FAILED"].includes(op.status));
  const lastActive = useRef(0);
  const [clock, updateClock] = useState(() => Date.now());
  const assigned = c?.assignee_id === admin;
  const remaining = c?.claim_until
    ? Date.parse(c.claim_until.slice(0, 19).replace(" ", "T") + "+08:00") - clock
    : 0;
  const mine = assigned && remaining > 0;
  const [waiting, track] = useState<{ id: number; action: string }>();
  const blocked = !!pending || !!waiting || busy;
  const choices =
    kind === "REASSIGN"
      ? d?.admins.map((a) => ({ id: a.id, label: a.name }))
      : kind === "REINSTATE"
        ? d?.actions
            .filter(
              (a) =>
                !d.actions.some((r) => r.reverses_id === a.id) &&
                (a.kind === "REJECT" || d.restrictions.some((r) => r.operation_id === a.operation_id)),
            )
            .map((a) => ({ id: a.id, label: explain(a.kind) + " · " + date(a.created_at) }))
        : d?.revisions
            .filter((r) => ["SUBMITTED", "PENDING_SAFETY_REVIEW"].includes(r.state))
            .map((r) => ({ id: r.id, label: explain(r.state) + " · " + date(r.created_at) }));
  const polling = !!pending || !!waiting;
  const settle = useEffectEvent(() => {
    if (!waiting) return;
    const saved = d?.ops.find((o) => o.id === waiting.id);
    if (!saved || !["FAILED", "COMPLETED", "RECONCILIATION_REQUIRED"].includes(saved.status)) return;
    track(undefined);
    if (saved.status === "COMPLETED") {
      if (waiting.action !== "CLAIM") {
        choose("");
        select("");
        note("");
        write("");
        pick(undefined);
        toast.success("Decision verified");
      }
    } else toast.error(saved.last_error || "Action needs review. Your notes are still available.");
    changed();
  });
  useEffect(() => {
    settle();
  }, [d, waiting]);
  useEffect(() => {
    const timer = setInterval(
      () => {
        updateClock(Date.now());
        set((v) => v + 1);
      },
      polling ? 3500 : 60000,
    );
    return () => clearInterval(timer);
  }, [polling]);
  async function act(action: string, appeal?: number) {
    if (!c || busy || waiting || pending) return;
    const confirmNeeded =
      ["REMOVE", "QUARANTINE", "SUSPEND", "REINSTATE"].includes(action) ||
      (action === "APPEAL" && decision === "REVERSED");
    if (confirmNeeded && !confirm("Confirm " + explain(action) + " for " + c.title + "?")) return;
    wait(true);
    try {
      const url = appeal ? root + "appeals/" + appeal + "/decision" : path + "/actions";
      const accepted = await api<{ operation_id: number }>(url, {
        kind: action,
        version: c.version,
        remarks: ["CLAIM", "RELEASE"].includes(action) ? explain(action) : remarks,
        explanation: ["REVIEW_APPEAL", "CLAIM", "RELEASE", "PRESERVE_EVIDENCE", "RELEASE_EVIDENCE"].includes(
          action,
        )
          ? ""
          : explanation,
        reason,
        confirm: confirmNeeded,
        severity: action === "SEVERITY" ? choice : undefined,
        revision: ["APPROVE", "REJECT", "REVISE"].includes(action) ? choice : undefined,
        reverse: action === "REINSTATE" ? choice : undefined,
        assignee: action === "REASSIGN" ? choice : undefined,
        messages:
          action === "REMOVE" && c.target_type === "CONVERSATION"
            ? selected.split(",").map(Number).filter(Boolean)
            : [],
        decision: action === "APPEAL" ? decision : undefined,
      });
      toast.info("Action queued for verification");
      track({ id: accepted.operation_id, action });
    } catch (e) {
      if (e instanceof Error) toast.error(e.message);
    } finally {
      wait(false);
      set((v) => v + 1);
    }
  }
  const renew = useEffectEvent(() => {
    if (!mine || blocked || !c || remaining > 300000 || remaining <= 0) return;
    if (Date.now() - lastActive.current < 240000) void act("CLAIM");
  });
  useEffect(() => {
    renew();
  }, [clock]);

  return (
    <Dialog open onOpenChange={close}>
      <DialogContent
        onPointerMove={() => {
          lastActive.current = Date.now();
        }}
        onKeyDown={() => {
          lastActive.current = Date.now();
        }}
        className="flex flex-col gap-0 p-0 max-sm:w-screen max-sm:h-dvh max-sm:rounded-none sm:max-w-6xl sm:h-[92dvh] overflow-hidden text-sm"
      >
        <DialogHeader className="px-6 py-4 border-b">
          <DialogTitle>
            Case #{id} {c && <Severity value={c.severity} />}
          </DialogTitle>
          <DialogDescription>
            {error || (c && c.title + " · " + explain(c.status)) || "Loading investigation…"}
          </DialogDescription>
        </DialogHeader>
        {d && c && (
          <>
            <section className="overflow-y-auto p-5 min-h-0 flex-1 grid gap-6 md:grid-cols-[1.2fr_1fr]">
              <div className="min-w-0 space-y-4">
                <h3 className="font-semibold">Original snapshot / Current content</h3>
                <Comparison before={d.snapshots[0]?.payload || {}} after={d.current || {}} />
                {["MESSAGE", "CONVERSATION"].includes(c.target_type) && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      const why = prompt("Why do you need additional context?");
                      if (why) show(why);
                    }}
                  >
                    Expand context
                  </Button>
                )}
                {d.revisions.map((r) => (
                  <details key={r.id}>
                    <summary className="cursor-pointer">
                      Revision #{r.id} · {explain(r.state)}
                    </summary>
                    <Comparison before={d.current || {}} after={r.content} />
                  </details>
                ))}
                <h3 className="font-semibold">Report submissions</h3>
                {d.reports.map((r) => (
                  <article key={r.id} className={box + " space-y-2 break-words"}>
                    <strong>
                      RPT-{r.id} · {r.reason_label}
                    </strong>
                    <p className="text-xs">
                      Reporter #{r.reporter_id} · {date(r.created_at)}
                    </p>
                    <p>{r.expired_at ? "Evidence expired" : r.details}</p>
                    <Media ids={d.files.filter((f) => f.report_id === r.id).map((f) => f.id)} />
                    {d.followups
                      .filter((f) => f.report_id === r.id)
                      .map((f) => (
                        <div key={f.id}>
                          <small>{date(f.created_at)}</small>
                          <p>{f.details}</p>
                          <Media
                            ids={d.files.filter((file) => file.followup_id === f.id).map((file) => file.id)}
                          />
                        </div>
                      ))}
                    <details>
                      <summary>Captured content</summary>
                      <Comparison
                        before={d.snapshots.find((s) => s.report_id === r.id)?.payload || {}}
                        after={d.current || {}}
                      />
                    </details>
                  </article>
                ))}
              </div>
              <aside className="min-w-0 space-y-4">
                <div className={box + " space-y-2"}>
                  <h3 className="font-semibold">Investigation summary</h3>
                  {!!c.hold_retention && <p role="status">Evidence expiry paused</p>}
                  {!!c.severity_review && <p role="alert">New high severity finding. Reassess the override.</p>}
                  {c.severity_note && <p>Severity override · {c.severity_note}</p>}
                  <p>
                    Account {String(d.account?.status || "—")} · Company{" "}
                    {String(d.company?.verification_status || "—")}
                  </p>
                  <p>
                    {c.reporter_count} distinct reporters ·{" "}
                    {d.history.filter((h) => h.status === "ACTION_TAKEN").length} prior actions
                  </p>
                  <p>
                    {c.assignee_id
                      ? "Assigned to #" + c.assignee_id + " until " + date(c.claim_until)
                      : "Unassigned"}
                  </p>
                  {mine && remaining < 300000 && (
                    <p role="alert" className="text-amber-600">
                      Claim expiring soon
                    </p>
                  )}
                  {d.restrictions.map((h) => (
                    <p key={h.id}>
                      {explain(h.kind)} · {h.target_type} #{h.target_id}
                    </p>
                  ))}
                  {d.history.map((h) => (
                    <p key={h.id}>
                      Related case #{h.id} · {explain(h.status)}
                    </p>
                  ))}
                  {d.findings.map((f) => (
                    <p key={f.id}>
                      Revision #{f.revision_id} · {f.mode} · {f.result} · {f.score ?? "Unavailable"}
                    </p>
                  ))}
                </div>
                {d.appeals.map((a) => (
                  <div key={a.id} className={box}>
                    <strong>
                      Appeal #{a.id} · {a.status}
                    </strong>
                    <p>{a.statement}</p>
                    <Media ids={d.files.filter((f) => f.appeal_id === a.id).map((f) => f.id)} />
                    {!a.resolved_at &&
                      (d.actions.find((x) => x.id === a.action_id)?.actor_id === admin ? (
                        <p>Independent administrator required.</p>
                      ) : (
                        <Button
                          variant="outline"
                          onClick={() => {
                            choose(a.reviewer_id === admin ? "APPEAL" : "REVIEW_APPEAL");
                            pick(a.id);
                            decide("UPHELD");
                          }}
                        >
                          {a.reviewer_id === admin
                            ? "Decide appeal"
                            : a.reviewer_id
                              ? "Take over appeal"
                              : "Review appeal"}
                        </Button>
                      ))}
                  </div>
                ))}
                <h3 className="font-semibold">Administrative timeline</h3>
                {d.actions
                  .slice()
                  .reverse()
                  .map((a) => (
                    <div key={a.id} className="border-l pl-3 break-words">
                      <strong>
                        #{a.id} · {explain(a.kind)}
                      </strong>
                      <p>{a.remarks}</p>
                      <small>
                        {date(a.created_at)} · Admin #{a.actor_id}
                      </small>
                    </div>
                  ))}
                {d.ops.map((op) => (
                  <Operation key={op.id} op={op} refresh={() => set((v) => v + 1)} />
                ))}
              </aside>
            </section>
            <footer className="border-t p-4 space-y-2 max-h-[43dvh] overflow-auto">
              {pending && (
                <p role="status">
                  Processing action #{pending.id} · {pending.current_step} · {explain(pending.status)}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {!d.completed && !mine && (!c.assignee_id || remaining <= 0) && (
                  <Button disabled={blocked} onClick={() => act("CLAIM")}>
                    Start Investigation
                  </Button>
                )}
                {mine && (
                  <Button disabled={blocked} variant="outline" onClick={() => act("RELEASE")}>
                    Release
                  </Button>
                )}
                <select
                  className={inputStyle}
                  aria-label="Take action"
                  value={kind}
                  onChange={(e) => {
                    choose(e.target.value);
                    pick(undefined);
                  }}
                >
                  <option value="">Take action…</option>
                  {(d.completed
                    ? ["REOPEN"]
                    : mine
                      ? available(c.target_type).filter((a) => a !== "RELEASE")
                      : ["REASSIGN"]
                  ).map((v) => (
                    <option key={v} value={v}>
                      {explain(v)}
                    </option>
                  ))}
                  <option value={c.hold_retention ? "RELEASE_EVIDENCE" : "PRESERVE_EVIDENCE"}>
                    {c.hold_retention ? "Resume evidence expiry" : "Preserve evidence"}
                  </option>
                  {["APPEAL", "REVIEW_APPEAL"].includes(kind) && (
                    <option value={kind}>
                      {explain(kind)} #{choice}
                    </option>
                  )}
                </select>
                {kind && (
                  <select
                    className={inputStyle}
                    aria-label="Decision reason"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  >
                    {decisions.map((t) => (
                      <option key={t} value={t}>
                        {explain(t)}
                      </option>
                    ))}
                  </select>
                )}
                {kind === "APPEAL" && (
                  <select
                    aria-label="Appeal decision"
                    className={inputStyle}
                    value={decision}
                    onChange={(e) => decide(e.target.value)}
                  >
                    {["UPHELD", "REVERSED", "MODIFIED"].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                )}
                {kind === "SEVERITY" && (
                  <select
                    aria-label="Severity"
                    value={choice ?? ""}
                    className={inputStyle}
                    onChange={(e) => pick(Number(e.target.value))}
                  >
                    <option disabled value="">
                      Choose severity
                    </option>
                    {level.map((v, i) => (
                      <option key={i} value={i}>
                        {v || "Clear override"}
                      </option>
                    ))}
                  </select>
                )}
                {["REASSIGN", "APPROVE", "REJECT", "REVISE", "REINSTATE"].includes(kind) && (
                  <select
                    className={inputStyle}
                    aria-label="Decision target"
                    value={choice || ""}
                    onChange={(e) => pick(Number(e.target.value))}
                  >
                    <option value="" disabled>
                      {kind === "REASSIGN"
                        ? "Choose administrator"
                        : kind === "REINSTATE"
                          ? "Choose enforcement"
                          : "Choose revision"}
                    </option>
                    {choices?.map((x) => (
                      <option key={x.id} value={x.id}>
                        #{x.id} · {x.label}
                      </option>
                    ))}
                  </select>
                )}
                {kind === "REMOVE" && c.target_type === "CONVERSATION" && (
                  <input
                    className={inputStyle}
                    value={selected}
                    onChange={(e) => select(e.target.value)}
                    aria-label="Message IDs"
                    placeholder="Message IDs, comma separated"
                  />
                )}
              </div>
              {kind && (
                <div className="flex flex-wrap items-center gap-2">
                  <textarea
                    disabled={blocked}
                    value={remarks}
                    onChange={(e) => note(e.target.value)}
                    className={inputStyle + " flex-1 min-w-40"}
                    aria-label="Internal remarks"
                    placeholder="Internal remarks (required)"
                    maxLength={2000}
                  />
                  <textarea
                    disabled={blocked}
                    aria-label={kind === "UPDATE" ? "Reporter update" : "Public explanation"}
                    value={explanation}
                    onChange={(e) => write(e.target.value)}
                    className={inputStyle + " flex-1 min-w-40"}
                    placeholder={
                      kind === "UPDATE" ? "Public update for reporters" : "Explanation for the affected user"
                    }
                    maxLength={1000}
                  />
                  <Button
                    disabled={!remarks.trim() || blocked}
                    onClick={() => act(kind, ["APPEAL", "REVIEW_APPEAL"].includes(kind) ? choice : undefined)}
                  >
                    {kind === "REVIEW_APPEAL" ? "Start appeal review" : "Submit decision"}
                  </Button>
                </div>
              )}
            </footer>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
function Operation({ op, refresh }: { op: Tables["operation"]; refresh: () => void }) {
  const [open, set] = useState(false);
  const path = root + "operations/" + op.id;
  const { data } = useData<{ steps: Tables["operation_step"][] }>(open ? path : "");
  return (
    <details onToggle={(e) => set(e.currentTarget.open)}>
      <summary>
        Operation #{op.id} · {explain(op.status)}
      </summary>
      {op.last_error}
      <p>{data?.steps.map((s) => s.step).join(" · ")}</p>
      {op.status === "RECONCILIATION_REQUIRED" && (
        <Button
          variant="outline"
          onClick={async () => {
            const remarks = prompt("Record reconciliation findings");
            if (remarks)
              try {
                await api(path + "/retry", { remarks });
                refresh();
              } catch {
                toast.error("Retry failed");
              }
          }}
        >
          Retry operation
        </Button>
      )}
    </details>
  );
}
