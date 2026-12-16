"use client";

import { useSyncExternalStore } from "react";
import type { ReportsPendingSummary } from "../types/reports.types";

let snapshot: ReportsPendingSummary | null = null;
const subscribers = new Set<() => void>();
let timer: ReturnType<typeof setInterval>;
let controller: AbortController | undefined;

export async function refreshPending() {
  if (document.hidden || !subscribers.size) return;
  controller?.abort();
  const request = new AbortController();
  controller = request;
  try {
    const res = await fetch("/api/vos-admin/reports/pending-count", { cache: "no-store", signal: request.signal });
    if (!res.ok) throw new Error();
    const next: ReportsPendingSummary = await res.json();
    if (request.signal.aborted) return;
    snapshot = next;
  } catch {
    if (request.signal.aborted) return;
    snapshot = null;
  }
  subscribers.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  if (subscribers.size === 1) {
    void refreshPending();
    timer = setInterval(refreshPending, 30000);
    document.addEventListener("visibilitychange", refreshPending);
  }
  return () => {
    subscribers.delete(listener);
    if (!subscribers.size) {
      clearInterval(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", refreshPending);
      snapshot = null;
    }
  };
}
const noop = () => () => {};
export function useReportsPending(enabled = true) {
  return useSyncExternalStore(enabled ? subscribe : noop, () => enabled ? snapshot : null, () => null);
}
