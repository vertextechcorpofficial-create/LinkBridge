import type { ReactNode } from "react";
import { CheckCheck, ChevronLeft, ChevronRight, Clock, Inbox, Loader2, Search, SearchCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type {
  ContentReportSource,
  ReportFilters,
  ReportPage,
  ReportRow,
  ReportSeverity,
  ReportStatus,
  ReportUser,
} from "../types/reports.types";
import { REPORT_STATUS_META } from "../services/reports.helpers";
import { REPORT_SEVERITY_META, REPORT_SOURCE_META, formatReportReference, reportRefPrefixForContent } from "../services/report-catalog";

export const selectStyle = "rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:ring-2 focus-visible:ring-ring";
export function userName(user: ReportUser | null, _id?: number | null) {
  void _id;
  return [user?.user_fname, user?.user_lname].filter(Boolean).join(" ") || user?.user_email || "Unknown user";
}
export function dateLabel(value: string | null | undefined) {
  if (!value || !value.trim()) return "—";
  const normalized = value.trim().replace(" ", "T");
  const iso = /([zZ]|[+-]\d{2}:?\d{2})$/.test(normalized) ? normalized : `${normalized}+08:00`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString("en-PH", {
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila",
  });
}
const statusStyle = {
  PENDING: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  UNDER_REVIEW: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  ACTIONED: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  DISMISSED: "bg-muted text-muted-foreground",
};
export function StatusBadge({ status }: { status: ReportStatus }) {
  return <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", statusStyle[status])}>{REPORT_STATUS_META[status]}</span>;
}
export function Tag({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-lg border bg-muted/40 px-2 py-1 text-xs font-medium">{children}</span>;
}
const severityStyle: Record<ReportSeverity, string> = {
  LOW: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  MEDIUM: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  HIGH: "bg-red-500/10 text-red-700 dark:text-red-300",
};
export function SeverityBadge({ severity }: { severity: ReportSeverity }) {
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-medium", severityStyle[severity])}>
      {REPORT_SEVERITY_META[severity]}
    </span>
  );
}
export function SourceBadge({ source }: { source: ContentReportSource }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium",
        source === "AI_POLICY_CHECK"
          ? "bg-purple-500/10 text-purple-700 dark:text-purple-300"
          : "bg-muted text-muted-foreground",
      )}
    >
      {REPORT_SOURCE_META[source]}
    </span>
  );
}

interface QueueProps<T extends ReportRow> {
  queue: {
    data?: ReportPage<T>; loading: boolean; error?: string; opening: number | null;
    filters: ReportFilters; search: string; setSearch: (v: string) => void;
    filter: (changes: Partial<ReportFilters>) => void; open: (id: number) => void; refresh: () => void;
  };
  reasons: Record<string, string>;
  columns: string[];
  messages?: boolean;
  showSeverity?: boolean;
  showSource?: boolean;
  searchPlaceholder?: string;
  children: (item: T) => ReactNode;
}

function referenceForItem(item: ReportRow): string {
  if ("target_type" in item && typeof item.target_type === "string") {
    return formatReportReference(
      item.reference_no,
      reportRefPrefixForContent(item.target_type as "JOB" | "COMPANY" | "PROFILE"),
      item.report_id,
    );
  }
  if ("message_id" in item) {
    const scope = "report_scope" in item && item.report_scope === "CONVERSATION" ? "CNV" : "MSG";
    return formatReportReference(item.reference_no, scope, item.report_id);
  }
  return formatReportReference(item.reference_no, "REV", item.report_id);
}

export function ReportQueue<T extends ReportRow>({
  queue,
  reasons,
  columns,
  messages,
  showSeverity,
  showSource,
  searchPlaceholder,
  children,
}: QueueProps<T>) {
  const { data, loading, error, filters, filter } = queue;
  const counts = data?.counts;
  const pages = Math.max(1, Math.ceil((data?.total || 0) / filters.pageSize));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          ["Total reports", counts?.all, Inbox, "text-primary"],
          ["Pending", counts?.pending, Clock, "text-amber-600 dark:text-amber-300"],
          ["Under review", counts?.under_review, SearchCheck, "text-sky-600 dark:text-sky-300"],
          ["Actioned / Dismissed", counts && counts.actioned + " / " + counts.dismissed, CheckCheck, "text-emerald-600 dark:text-emerald-300"],
        ] as const).map(([label, value, Icon, color]) => (
          <div key={label} className="rounded-2xl border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
              {label}<Icon className={cn("size-4 shrink-0", color)} />
            </div>
            <div className="mt-1 text-2xl font-bold tabular-nums">{value ?? "—"}</div>
          </div>
        ))}
      </div>
      <section className="overflow-hidden rounded-2xl border bg-card shadow-xs" aria-busy={loading}>
        <div className="space-y-4 border-b p-4">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Report status">
            {Object.entries({ "": "All", ...REPORT_STATUS_META }).map(([status, label]) => (
              <Button key={status} size="sm" className="rounded-full" aria-pressed={filters.status === status}
                variant={filters.status === status ? "default" : "ghost"} onClick={() => filter({ status })}>{label}</Button>
            ))}
          </div>
          <div className="flex flex-col gap-2 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
              <Input aria-label="Search reports" className="pl-9" maxLength={150}
                placeholder={
                  searchPlaceholder ||
                  (messages
                    ? "Search by name, email, job, details or reference no."
                    : "Search by company, title, reporter, details or reference no.")
                }
                value={queue.search} onChange={e => queue.setSearch(e.target.value)} />
            </div>
            {messages && <select aria-label="Scope" className={selectStyle} value={filters.scope} onChange={e => filter({ scope: e.target.value })}>
              <option value="">All scopes</option><option value="MESSAGE">Chat bubble</option><option value="CONVERSATION">Conversation</option>
            </select>}
            {showSeverity && <select aria-label="Severity" className={selectStyle} value={filters.severity || ""} onChange={e => filter({ severity: e.target.value })}>
              <option value="">All severities</option>
              {Object.entries(REPORT_SEVERITY_META).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>}
            {showSource && <select aria-label="Source" className={selectStyle} value={filters.source || ""} onChange={e => filter({ source: e.target.value })}>
              <option value="">All sources</option>
              {Object.entries(REPORT_SOURCE_META).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>}
            <select aria-label="Report reason" className={selectStyle} value={filters.reason} onChange={e => filter({ reason: e.target.value })}>
              <option value="">All reasons</option>
              {Object.entries(reasons).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </div>
        </div>
        {error ? <div role="alert" className="space-x-3 p-8 text-center text-sm">{error} <Button variant="outline" onClick={queue.refresh}>Retry</Button></div>
          : loading ? <div className="flex justify-center gap-2 p-12 text-sm" role="status"><Loader2 className="size-5 animate-spin" />Loading reports…</div>
          : !data?.items.length ? <div className="p-12 text-center text-sm text-muted-foreground">No reports match this view.</div>
          : <Table>
            <TableHeader className="bg-muted/50"><TableRow>
              {["Reference", ...columns, "Report status", "Submitted", "Action"].map(c => <TableHead key={c} className="px-4 text-xs">{c}</TableHead>)}
            </TableRow></TableHeader>
            <TableBody>
              {data.items.map(item => {
                const refNo = referenceForItem(item);
                return (
                <TableRow key={item.report_id} className="[&>td]:px-4 [&>td]:py-4">
                  <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">{refNo}</TableCell>
                  {children(item)}
                  <TableCell><StatusBadge status={item.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{dateLabel(item.created_at)}</TableCell>
                  <TableCell><Button variant="outline" size="sm" disabled={!!queue.opening}
                    onClick={() => queue.open(item.report_id)} aria-label={`Review report ${refNo}`}>
                    {queue.opening === item.report_id && <Loader2 className="animate-spin" />}
                    {["ACTIONED", "DISMISSED"].includes(item.status) ? "View" : "Review"}
                  </Button></TableCell>
                </TableRow>
                );
              })}
            </TableBody>
          </Table>}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground">
          <span>{data?.total ?? "—"} {data?.total === 1 ? "report" : "reports"}</span>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon-sm" aria-label="Previous page" disabled={loading || filters.page <= 1}
              onClick={() => filter({ page: filters.page - 1 })}><ChevronLeft /></Button>
            Page {filters.page} of {pages}
            <Button variant="outline" size="icon-sm" aria-label="Next page" disabled={loading || filters.page >= pages}
              onClick={() => filter({ page: filters.page + 1 })}><ChevronRight /></Button>
          </div>
        </div>
      </section>
    </div>
  );
}
