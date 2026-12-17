"use client";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Flag, ShieldCheck, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useSearchParams } from "next/navigation";
import { targets, explain } from "./policy";
import { Submission, Media, api, box, useData, inputStyle, date } from "./client";
import type { ownerView } from "./server/owner";
type Summary = { id: number; type: string; title: string; reason: string; submitted: string; status: string };
type Report = Summary & {
  details: string;
  evidence: number[];
  expired: boolean;
  updates: { date: string; text: string }[];
  followups: { created: string; details: string; evidence: number[] }[];
};
export function MyReports() {
  const params = useSearchParams();
  const [id, select] = useState(Number(params.get("id")) || 0),
    [tick, set] = useState(0);
  const [search, query] = useState(""),
    [type, filter] = useState(""),
    [status, show] = useState("");
  const { data, error } = useData<Summary[]>("shared/reports/mine", tick);
  const { data: r, error: problem } = useData<Report>(id ? "shared/reports/mine/" + id : "", tick);
  const results = data?.filter(
    (i) =>
      (!type || i.type === type) &&
      (!status || status === i.status) &&
      ("RPT-" + i.id + " " + i.title + " " + i.reason).toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <main className="mx-auto w-full max-w-6xl p-4 md:p-8 space-y-6">
      <header className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Reports</h1>
          <p className="text-sm text-muted-foreground">
            Track your reports and share additional information privately.
          </p>
        </div>
        <Link className="text-sm underline underline-offset-4" href="/linkbridge/safety">
          Decisions and appeals
        </Link>
      </header>
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {["", "In Review", "Completed"].map((v) => (
          <button
            key={v}
            className={box + " text-left text-xs sm:text-sm " + (status === v ? "border-primary" : "")}
            onClick={() => show(v)}
          >
            {v || "Submitted"}
            <strong className="block text-2xl pt-1">
              {data?.filter((i) => !v || i.status === v).length ?? "—"}
            </strong>
          </button>
        ))}
      </div>
      <section className={box}>
        <div className="flex flex-wrap gap-2 mb-4">
          <input
            type="search"
            className={inputStyle + " flex-1"}
            placeholder="Search reports…"
            aria-label="Search reports"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
          <select aria-label="Type" className={inputStyle} value={type} onChange={(e) => filter(e.target.value)}>
            <option value="">All types</option>
            {targets.map((t) => (
              <option key={t} value={t}>
                {explain(t)}
              </option>
            ))}
          </select>
          <select aria-label="Status" className={inputStyle} value={status} onChange={(e) => show(e.target.value)}>
            <option value="">All statuses</option>
            {["Received", "In Review", "Completed"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        {!results?.length && (
          <p className="py-14 text-sm text-center text-muted-foreground">
            <Flag className="mx-auto mb-3" />
            {error || (data ? "No matching reports" : "Loading reports…")}
          </p>
        )}
        {results?.map((i) => (
          <button
            key={i.id}
            className="w-full flex flex-wrap items-center gap-3 text-left py-4 border-t text-sm hover:bg-muted/60"
            onClick={() => select(i.id)}
          >
            <span className="font-mono text-xs text-muted-foreground w-20">RPT-{i.id}</span>
            <span className="flex-1 min-w-32 font-medium break-words">
              {i.title}
              <small className="block text-muted-foreground">
                {explain(i.type)} · {date(i.submitted)}
              </small>
            </span>
            <span className="bg-muted py-1 px-2 rounded-full text-xs">{i.status}</span>
            <ChevronRight className="size-4" />
          </button>
        ))}
      </section>
      <Dialog open={!!id} onOpenChange={() => select(0)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto text-sm">
          <DialogHeader>
            <DialogTitle>
              RPT-{id} · {r?.title}
            </DialogTitle>
            <DialogDescription>{problem || r?.status || "Loading…"}</DialogDescription>
          </DialogHeader>
          {r && (
            <>
              <div className="bg-muted p-4 rounded-lg">
                <strong>{r.reason}</strong>
                <p className="whitespace-pre-wrap break-words my-2">
                  {r.expired ? "Evidence expired" : r.details}
                </p>
                <Media ids={r.evidence} />
              </div>
              <h3 className="font-semibold">Report timeline</h3>
              <div className="border-l pl-4 space-y-3">
                <p>{date(r.submitted)} · Received</p>
                {[
                  ...r.updates,
                  ...r.followups.map((f) => ({ date: f.created, text: f.details, evidence: f.evidence })),
                ]
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((u, i) => (
                    <div key={i}>
                      <small>{date(u.date)}</small>
                      <p className="whitespace-pre-wrap break-words">{u.text}</p>
                      {"evidence" in u && <Media ids={u.evidence as number[]} />}
                    </div>
                  ))}
              </div>
              {r.status !== "Completed" && (
                <Submission
                  title={r.title}
                  label="Add Information"
                  path={"shared/reports/mine/" + id + "/followups"}
                  onDone={() => set(tick + 1)}
                />
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
type Owner = Awaited<ReturnType<typeof ownerView>>;
export function Decisions() {
  const [tick, set] = useState(0),
    [busy, wait] = useState(false);
  const { data, error } = useData<Owner>("shared/moderation/edit-requests", tick);
  return (
    <main className="max-w-3xl w-full mx-auto p-6 space-y-5">
      <ShieldCheck />
      <h1 className="text-2xl font-semibold">Decisions and appeals</h1>
      <p className="text-muted-foreground text-sm">
        {error ||
          "You can appeal an eligible decision once within 30 days. A different administrator will review it."}
      </p>
      {data && !data.decisions.length && !data.edits.length && (
        <p>No pending corrections or eligible decisions.</p>
      )}
      {data?.edits.map((e) => (
        <form
          key={e.id}
          className={box + " space-y-3"}
          onSubmit={async (event) => {
            event.preventDefault();
            wait(true);
            try {
              await api(
                "shared/moderation/edit-requests/" + e.id + "/resubmit",
                Object.fromEntries(new FormData(event.currentTarget)),
              );
              toast.success("Correction submitted");
              set(tick + 1);
            } catch (e) {
              if (e instanceof Error) toast.error(e.message);
            } finally {
              wait(false);
            }
          }}
        >
          <h2 className="font-semibold">{e.title}</h2>
          <p>{e.instruction}</p>
          <small>Due {date(e.due)}</small>
          {e.fields.map((f) => (
            <label key={f} className="block text-sm">
              {explain(f)}
              <textarea className={inputStyle + " w-full"} name={f} maxLength={5000} />
            </label>
          ))}
          <Button disabled={busy}>Submit correction</Button>
        </form>
      ))}
      {data?.decisions.map((a) => (
        <section key={a.id} className={box + " space-y-3"}>
          <strong>{a.title}</strong>
          <p className="text-xs">
            {explain(a.kind)} · {date(a.date)}
          </p>
          <p>{a.explanation}</p>
          {a.status ? (
            <div className="space-y-2 break-words">
              <p className="font-medium">Appeal · {explain(a.status)}</p>
              {a.submitted && <small>{date(a.submitted)}</small>}
              <p className="whitespace-pre-wrap">{a.statement || "Evidence expired"}</p>
              <Media ids={a.evidence} />
              {a.decision && <p className="rounded-md bg-muted p-3">{a.decision}</p>}
            </div>
          ) : (
            <Submission
              label="Appeal Decision"
              title={a.title}
              path={"shared/moderation/actions/" + a.id + "/appeal"}
              onDone={() => set(tick + 1)}
            />
          )}
        </section>
      ))}
    </main>
  );
}
