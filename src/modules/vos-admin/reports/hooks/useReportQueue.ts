"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { ReportFilters, ReportKind, ReportPage, ReportRow } from "../types/reports.types";
import { refreshPending } from "./useReportsPending";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const payload = await res.json();
  if (!res.ok) throw new Error(payload.error || "Could not load reports.");
  for (const warning of payload.warnings ?? []) toast.warning(warning, { duration: 10000 });
  return payload;
}
function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : "Something went wrong. Try again.";
}
export function useReportQueue<T extends ReportRow, D extends T>(
  kind: ReportKind,
  revision: number,
  initialFilters?: Partial<ReportFilters>,
) {
  const base = "/api/vos-admin/reports/" + kind;
  const [filters, setFilters] = useState<ReportFilters>({
    status: "",
    reason: "",
    scope: "",
    severity: "",
    source: "",
    target_type: "",
    q: "",
    page: 1,
    pageSize: 20,
    ...initialFilters,
  });
  const [search, setSearch] = useState("");
  const [reload, setReload] = useState(0);
  const [result, setResult] = useState<{ key: string; queryKey: string; data?: ReportPage<T>; error?: string }>();
  const [detail, setDetail] = useState<D | null>(null);
  const [opening, setOpening] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const detailRequest = useRef<AbortController | null>(null);
  const submitting = useRef(false);
  const query = new URLSearchParams(
    Object.entries(filters)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)]),
  ).toString();
  const queryKey = [revision, query].join(":");
  const key = [revision, reload, query].join(":");

  useEffect(() => {
    if (search === filters.q) return;
    const timeout = setTimeout(() => setFilters(prev => ({ ...prev, q: search, page: 1 })), 300);
    return () => clearTimeout(timeout);
  }, [search, filters.q]);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    request<ReportPage<T>>(base + "?" + query, { signal }).then(data => {
      if (signal.aborted) return;
      const last = Math.max(1, Math.ceil(data.total / filters.pageSize));
      if (filters.page > last) setFilters(prev => ({ ...prev, page: last }));
      else setResult({ data, key, queryKey });
    }).catch(err => {
      if (!signal.aborted) setResult({ error: errorMessage(err), key, queryKey });
    });
    return () => controller.abort();
  }, [base, query, key, queryKey, filters.page, filters.pageSize]);
  useEffect(() => () => detailRequest.current?.abort(), []);

  function refresh() {
    setReload(value => value + 1);
    void refreshPending();
  }
  async function open(id: number, offset?: number) {
    const existingRow = result?.data?.items.find((r) => r.report_id === id);
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setOpening(id);
    try {
      const url = base + "/" + id + (offset === undefined ? "" : "?offset=" + offset);
      const { item } = await request<{ item: D }>(url, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (offset === undefined) {
        setDetail(item);
        if (!existingRow || existingRow.status !== item.status) {
          refresh();
        }
      }
      return item;
    } catch (err) {
      if (!controller.signal.aborted) toast.error(errorMessage(err));
    } finally {
      if (!controller.signal.aborted) setOpening(null);
    }
  }
  function close() {
    if (submitting.current) return;
    detailRequest.current?.abort();
    setOpening(null);
    setDetail(null);
  }
  async function save(body: object) {
    if (!detail || submitting.current || opening) return;
    submitting.current = true;
    setSaving(true);
    try {
      const result = await request<{ warnings: string[] }>(base + "/" + detail.report_id, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      if (!result.warnings.length) toast.success("Moderation decision saved.");
      setDetail(null);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }
  return {
    filters, search, setSearch, detail, opening, saving, open, save, close, refresh, setDetail,
    filter: (changes: Partial<ReportFilters>) => setFilters(prev => ({ ...prev, page: 1, ...changes })),
    data: result?.data,
    loading: !result || (result.queryKey !== queryKey && result.key !== key),
    error: result?.key === key ? result.error : undefined,
  };
}
