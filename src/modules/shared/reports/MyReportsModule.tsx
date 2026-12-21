"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Inbox,
  Loader2,
  RefreshCw,
  Search,
  SearchCheck,
  ShieldCheck,
} from "lucide-react";
import { PortalPageHeader } from "@/components/shared/layout/PortalPageHeader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { MyReportSummary, ReportStatus } from "@/modules/vos-admin/reports/types/reports.types";
import {
  REPORT_STATUS_META,
  REVIEW_DECISION_META,
} from "@/modules/vos-admin/reports/services/reports.helpers";
import { StatusBadge, Tag, dateLabel, selectStyle } from "@/modules/vos-admin/reports/components/ReportQueue";

const TARGET_LABELS: Record<MyReportSummary["target_type"], string> = {
  JOB: "Job Posting",
  COMPANY: "Company",
  PROFILE: "User Profile",
  MESSAGE: "Message",
  CONVERSATION: "Conversation",
  REVIEW: "Company Review",
};

const PAGE_SIZE_OPTIONS = [10, 20, 50] as const;

export function MyReportsModule() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const deepLinkId = searchParams.get("report");
  const [items, setItems] = useState<MyReportSummary[]>([]);
  const [reloadTick, setReloadTick] = useState(0);
  const [loadedTick, setLoadedTick] = useState(-1);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [selected, setSelected] = useState<MyReportSummary | null>(null);
  const loading = loadedTick !== reloadTick;

  const refresh = useCallback(() => {
    setError(null);
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/shared/reports/mine", { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(payload?.error || "Could not load your reports.");
        if (!controller.signal.aborted) {
          const loaded: MyReportSummary[] = Array.isArray(payload.items) ? payload.items : [];
          setItems(loaded);
          if (deepLinkId) {
            const needle = deepLinkId.toLowerCase();
            const match = loaded.find(
              (r) =>
                r.reference_no.toLowerCase() === needle ||
                r.id.toLowerCase() === needle ||
                String(r.report_id) === deepLinkId,
            );
            if (match) setSelected(match);
          }
          setError(null);
          setLoadedTick(reloadTick);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Could not load your reports.");
          setLoadedTick(reloadTick);
        }
      });
    return () => controller.abort();
  }, [reloadTick, deepLinkId]);

  function closeModal() {
    setSelected(null);
    if (deepLinkId) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("report");
      const qs = next.toString();
      router.replace(qs ? `?${qs}` : window.location.pathname, { scroll: false });
    }
  }

  const counts = useMemo(() => {
    const pending = items.filter((i) => i.status === "PENDING").length;
    const reviewing = items.filter((i) => i.status === "UNDER_REVIEW").length;
    const resolved = items.filter((i) => i.status === "ACTIONED" || i.status === "DISMISSED").length;
    return { total: items.length, pending, reviewing, resolved };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter && item.target_type !== typeFilter) return false;
      if (statusFilter && item.status !== statusFilter) return false;
      if (!q) return true;
      return [
        item.reference_no,
        item.id,
        item.target_title,
        TARGET_LABELS[item.target_type],
        item.reason_label,
        item.report_details ?? "",
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [items, search, typeFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginated = useMemo(
    () => filtered.slice(startIndex, startIndex + pageSize),
    [filtered, startIndex, pageSize],
  );
  const rangeStart = filtered.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + pageSize, filtered.length);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <PortalPageHeader />
      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
        <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-8">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
            <div className="flex items-center gap-3 min-w-0">
              <Flag className="size-11 shrink-0 rounded-2xl border border-primary/20 bg-primary/10 p-2.5 text-primary" />
              <div className="min-w-0">
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My Reports</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Track the status of reports you have submitted to LinkBridge Trust &amp; Safety.
                </p>
              </div>
            </div>
            <Button variant="outline" className="rounded-full" onClick={refresh} disabled={loading}>
              <RefreshCw className={cn("size-4", loading && "animate-spin")} /> Refresh
            </Button>
          </header>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(
              [
                ["Submitted", counts.total, Inbox, "text-primary"],
                ["Pending", counts.pending, Clock, "text-amber-600 dark:text-amber-300"],
                ["Under review", counts.reviewing, SearchCheck, "text-sky-600 dark:text-sky-300"],
                ["Resolved", counts.resolved, CheckCircle2, "text-emerald-600 dark:text-emerald-300"],
              ] as const
            ).map(([label, value, Icon, color]) => (
              <div key={label} className="rounded-2xl border bg-card p-4 shadow-xs">
                <div className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
                  {label}
                  <Icon className={cn("size-4 shrink-0", color)} />
                </div>
                <div className="mt-1 text-2xl font-bold tabular-nums">{loading ? "—" : value}</div>
              </div>
            ))}
          </div>

          <section className="overflow-hidden rounded-2xl border bg-card shadow-xs" aria-busy={loading}>
            <div className="flex flex-col gap-2 border-b p-4 md:flex-row">
              <div className="relative flex-1">
                <Search className="absolute top-2.5 left-3 size-4 text-muted-foreground" />
                <Input
                  aria-label="Search my reports"
                  className="pl-9"
                  maxLength={120}
                  placeholder="Search by item, reason, details, or reference ID"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <select
                aria-label="Report type"
                className={cn(selectStyle, "max-md:text-base max-md:h-10")}
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All types</option>
                {Object.entries(TARGET_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Report status"
                className={cn(selectStyle, "max-md:text-base max-md:h-10")}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                {(Object.entries(REPORT_STATUS_META) as [ReportStatus, string][]).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            {error ? (
              <div role="alert" className="space-x-3 p-8 text-center text-sm">
                {error}{" "}
                <Button variant="outline" size="sm" onClick={refresh}>
                  Retry
                </Button>
              </div>
            ) : loading ? (
              <div className="flex justify-center gap-2 p-12 text-sm text-muted-foreground" role="status">
                <Loader2 className="size-5 animate-spin" /> Loading your reports…
              </div>
            ) : !filtered.length ? (
              <div className="p-12 text-center text-sm text-muted-foreground">
                <Flag className="mx-auto mb-3 size-8 opacity-40" />
                {items.length ? "No reports match your filters." : "You have not submitted any reports yet."}
              </div>
            ) : (
              <>
                {/* Mobile Card List */}
                <div className="md:hidden divide-y divide-border">
                  {paginated.map((item) => (
                    <div key={item.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-mono text-xs text-muted-foreground">{item.reference_no}</span>
                        <StatusBadge status={item.status} />
                      </div>
                      <p className="text-sm font-medium text-foreground line-clamp-2 wrap-anywhere">
                        {item.target_title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Tag>{TARGET_LABELS[item.target_type]}</Tag>
                        <Tag>{item.reason_label}</Tag>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border/60">
                        <span className="text-xs text-muted-foreground">
                          {dateLabel(item.created_at)}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-9 px-3 text-xs"
                          onClick={() => setSelected(item)}
                        >
                          View
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop 7-Column Table */}
                <div className="hidden md:block">
                  <Table>
                    <TableHeader className="bg-muted/50">
                      <TableRow>
                        {["Reference", "Reported item", "Type", "Reason", "Status", "Submitted", "Action"].map(
                          (col) => (
                            <TableHead key={col} className="px-4 text-xs">
                              {col}
                            </TableHead>
                          ),
                        )}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginated.map((item) => (
                        <TableRow key={item.id} className="[&>td]:px-4 [&>td]:py-4">
                          <TableCell className="font-mono text-xs text-muted-foreground whitespace-nowrap">{item.reference_no}</TableCell>
                          <TableCell className="min-w-44 max-w-64 whitespace-normal">
                            <div className="line-clamp-2 font-medium wrap-anywhere">{item.target_title}</div>
                          </TableCell>
                          <TableCell>
                            <Tag>{TARGET_LABELS[item.target_type]}</Tag>
                          </TableCell>
                          <TableCell>
                            <Tag>{item.reason_label}</Tag>
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={item.status} />
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {dateLabel(item.created_at)}
                          </TableCell>
                          <TableCell>
                            <Button variant="outline" size="sm" onClick={() => setSelected(item)}>
                              View
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination Footer */}
                <div className="flex flex-col gap-3 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Showing {rangeStart}–{rangeEnd} of {filtered.length}{" "}
                    {filtered.length === 1 ? "report" : "reports"}
                  </span>
                  <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                    <div className="flex items-center gap-2">
                      <span>Rows</span>
                      <Select
                        value={String(pageSize)}
                        onValueChange={(value) => {
                          setPageSize(Number(value));
                          setPage(1);
                        }}
                      >
                        <SelectTrigger
                          size="sm"
                          className="h-8 w-[72px] text-xs"
                          aria-label="Reports per page"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent side="top" position="popper">
                          {PAGE_SIZE_OPTIONS.map((size) => (
                            <SelectItem key={size} value={String(size)}>
                              {size}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Previous page"
                        disabled={currentPage <= 1}
                        onClick={() => setPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
                      >
                        <ChevronLeft className="size-4" />
                      </Button>
                      <span className="min-w-[5.5rem] text-center font-medium text-foreground tabular-nums">
                        Page {currentPage} of {totalPages}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        aria-label="Next page"
                        disabled={currentPage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, Math.min(p, totalPages) + 1))}
                      >
                        <ChevronRight className="size-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      <Dialog open={!!selected} onOpenChange={(open) => !open && closeModal()}>
        <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2">
                  <span className="font-mono">{selected.reference_no}</span>
                  <StatusBadge status={selected.status} />
                  {selected.review_decision && (
                    <Tag>{REVIEW_DECISION_META[selected.review_decision]}</Tag>
                  )}
                </DialogTitle>
                <DialogDescription>
                  {TARGET_LABELS[selected.target_type]} · Submitted {dateLabel(selected.created_at)}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm wrap-anywhere">
                <div className="rounded-xl border bg-muted/30 p-3">
                  <p className="text-xs font-semibold text-muted-foreground">Reported item</p>
                  <p className="mt-0.5 font-medium">{selected.target_title}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">Reason</p>
                  <Tag>{selected.reason_label}</Tag>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted-foreground">Your details</p>
                  <p className="whitespace-pre-wrap rounded-xl border bg-muted/20 p-3 text-muted-foreground">
                    {selected.report_details || "No additional details were provided."}
                  </p>
                </div>

                {(selected.admin_response || selected.review_decision) && (
                  <div className="space-y-2 rounded-xl border border-primary/20 bg-primary/5 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                        <ShieldCheck className="size-4" /> Trust &amp; Safety Response
                      </p>
                      {selected.review_decision && (
                        <Tag>{REVIEW_DECISION_META[selected.review_decision]}</Tag>
                      )}
                    </div>
                    {selected.admin_response && (
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                        {selected.admin_response}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-2 border-t pt-3 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">Status timeline</p>
                  <p>• Submitted on {dateLabel(selected.created_at)}</p>
                  {selected.status === "UNDER_REVIEW" && (
                    <p>• Currently under review by LinkBridge Trust &amp; Safety.</p>
                  )}
                  {(selected.status === "ACTIONED" || selected.status === "DISMISSED") && (
                    <p>
                      • Review completed
                      {selected.reviewed_at ? ` on ${dateLabel(selected.reviewed_at)}` : ""}.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
