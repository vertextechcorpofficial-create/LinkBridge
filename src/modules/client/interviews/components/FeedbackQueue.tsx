"use client";

import { useEffect, useState } from "react";
import { Bell, ClipboardList, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Interview, InterviewApplication } from "../types";
import { manilaDay } from "../../dashboard/applicationPeriods";
import { needsFeedback } from "./interviewUtils";

interface Assignment { evaluationId: number; reviewerId: number; due: string }
interface Queue {
  userId: number;
  companyId: number;
  pendingIds: number[];
  team: { id: number; name: string }[];
  assignments: Assignment[];
}
const endpoint = "/api/client/interviews/assignments";

export function FeedbackQueue({ interviews, onEvaluate }: {
  interviews: Interview[];
  onEvaluate: (interview: Interview) => void;
}) {
  const [queue, setQueue] = useState<Queue>();
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [mine, setMine] = useState(false);
  const [editing, setEditing] = useState<InterviewApplication | null>(null);
  const [saving, setSaving] = useState(false);
  const [remind, setRemind] = useState(false);
  const [today, setToday] = useState(() => manilaDay(new Date().toISOString()));

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      try {
        const res = await fetch(endpoint, { signal, cache: "no-store" });
        if (!res.ok) throw new Error();
        const data: Queue = await res.json();
        if (signal.aborted) return;
        setQueue(data);
        setFailed(false);
        setToday(manilaDay(new Date().toISOString()));
        try { setRemind(localStorage.getItem(reminderKey(data)) === "yes"); }
        catch { setRemind(false); }
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    }
    void load();
    const refreshIfVisible = () => { if (!document.hidden) void load(); };
    const timer = setInterval(refreshIfVisible, 60000);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [interviews, refresh]);

  function reminderKey(data: Queue) {
    return `linkbridge:feedback:${data.companyId}:${data.userId}`;
  }

  if (failed) return <Button variant="outline" onClick={() => setRefresh((n) => n + 1)}>Retry loading feedback assignments</Button>;
  if (!queue) return <p role="status" className="text-xs text-muted-foreground">Loading feedback assignments…</p>;

  const pending = new Set(queue.pendingIds);
  const tasks = interviews.filter(needsFeedback).flatMap((interview) =>
    (interview.applications ?? []).filter((app) => app.attendance_status === "PENDING" && pending.has(app.interview_application_id)).map((app) => {
      const assignment = queue.assignments.find((a) => a.evaluationId === app.interview_application_id);
      return { app, interview, assignment, due: assignment?.due ?? "", reviewer: queue.team.find((m) => m.id === assignment?.reviewerId) };
    })
  ).sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
  const overdue = tasks.filter((item) => item.due && item.due < today).length;
  const assigned = tasks.filter((item) => item.reviewer?.id === queue.userId);
  const dueNow = assigned.filter((item) => item.due && item.due <= today).length;
  const current = tasks.find(({ app }) => app.interview_application_id === editing?.interview_application_id);
  const visible = mine ? assigned : tasks;

  async function save(value: Assignment | { evaluationId: number; remove: true }) {
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Could not save this assignment.");
      setEditing(null);
      setRefresh((n) => n + 1);
      toast.success(json.assignment ? "Feedback assigned" : "Assignment removed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save this assignment.");
    } finally { setSaving(false); }
  }

  return (
    <section className="rounded-2xl border bg-card shadow-sm" aria-label="Feedback assignments">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
        className="flex w-full flex-wrap items-center gap-2 px-4 py-3.5 text-sm font-semibold">
        <ClipboardList className="size-4 text-primary" /> Feedback assignments
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{tasks.length} pending {tasks.length === 1 ? "evaluation" : "evaluations"}</span>
        {overdue > 0 && <span className="text-xs text-destructive">{overdue} overdue</span>}
        <ChevronDown className={`ml-auto size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
      </button>
      {remind && dueNow > 0 && <p role="status" className="px-4 pb-3 text-sm text-amber-700 dark:text-amber-300">
        You have {dueNow} {dueNow === 1 ? "evaluation" : "evaluations"} due today or overdue.
      </p>}
      {expanded && <div className="border-t p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <Button size="sm" variant={mine ? "default" : "outline"} aria-pressed={mine}
            onClick={() => setMine(!mine)}>Assigned to me ({assigned.length})</Button>
          <label className="flex items-center gap-2">
            <Bell className="size-3.5" /> Remind me here when due
            <input type="checkbox" checked={remind} onChange={(e) => {
              try {
                localStorage.setItem(reminderKey(queue), e.target.checked ? "yes" : "no");
                setRemind(e.target.checked);
              } catch { toast.error("Browser storage is unavailable."); }
            }} />
          </label>
        </div>
        {!visible.length && <p className="py-3 text-sm text-muted-foreground">No pending evaluations in this view.</p>}
        <div className="max-h-80 divide-y overflow-auto">
          {visible.map(({ app, interview, due, reviewer }) => (
            <div key={app.interview_application_id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{app.applicant_name} · {app.job_title}</p>
                <p className="mt-1 text-muted-foreground wrap-anywhere">{interview.scheduled_at.slice(0, 10)} · {reviewer?.name || "Unassigned"}
                  {due && <span className={due < today ? "text-destructive" : ""}> · {due < today ? "Overdue" : "Due"} {due}</span>}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button size="sm" variant="outline" onClick={() => setEditing(app)}>{due ? "Reassign" : "Assign"}</Button>
                <Button size="sm" variant="secondary" onClick={() => onEvaluate({ ...interview, applications: [app] })}>Evaluate</Button>
              </div>
            </div>
          ))}
        </div>
      </div>}
      <Dialog open={!!current} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        {current && <DialogContent className="sm:max-w-md max-md:max-w-[calc(100vw-1rem)] max-md:max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="pr-8">Assign feedback</DialogTitle>
            <DialogDescription className="wrap-anywhere">{current.app.applicant_name} · {current.app.job_title}</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void save({ evaluationId: current.app.interview_application_id, reviewerId: Number(form.get("reviewer")), due: String(form.get("due")) });
          }}>
            <label className="block text-sm">Reviewer
              <select required name="reviewer" className="mt-1 block w-full rounded-lg border bg-background p-2 max-md:min-h-10 max-md:text-base" defaultValue={current.reviewer?.id ?? queue.userId}>
                {queue.team.map((member) => <option key={member.id} value={member.id}>{member.name}{member.id === queue.userId ? " (me)" : ""}</option>)}
              </select>
            </label>
            <label className="block text-sm">Due date (Manila)
              <input required name="due" type="date" defaultValue={current.due || today}
                className="mt-1 block w-full rounded-lg border bg-background p-2 max-md:min-h-10 max-md:text-base" />
            </label>
            <p className="text-xs text-muted-foreground">Visible to your hiring team. No email or candidate message is sent.</p>
            <div className="flex flex-wrap justify-end gap-2">
              {current.assignment && <Button disabled={saving} type="button" variant="outline"
                onClick={() => void save({ evaluationId: current.app.interview_application_id, remove: true })}>Unassign</Button>}
              <Button type="submit" disabled={saving || !queue.team.length}>Save assignment</Button>
            </div>
          </form>
        </DialogContent>}
      </Dialog>
    </section>
  );
}
