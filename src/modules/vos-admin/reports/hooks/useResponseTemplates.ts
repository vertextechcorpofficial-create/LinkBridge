"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import type { ReportResponseTemplate, ReviewDecision } from "../types/reports.types";

interface TemplateStoreState {
  templates: ReportResponseTemplate[];
  error: string | null;
  loaded: boolean;
  loading: boolean;
  fetchedAt: number;
}

const CLIENT_TTL_MS = 60_000;

let storeState: TemplateStoreState = {
  templates: [],
  error: null,
  loaded: false,
  loading: false,
  fetchedAt: 0,
};

let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return storeState;
}

export async function refreshResponseTemplates(force = false): Promise<void> {
  const now = Date.now();
  if (!force && storeState.loaded && !storeState.error && now - storeState.fetchedAt < CLIENT_TTL_MS) {
    return;
  }
  if (inflight) return inflight;

  storeState = { ...storeState, loading: true, error: null };
  emit();

  inflight = (async () => {
    try {
      const res = await fetch(`/api/vos-admin/reports/templates${force ? "?fresh=true" : ""}`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not load response templates.");
      const list = Array.isArray(data.templates) ? (data.templates as ReportResponseTemplate[]) : [];
      storeState = {
        templates: list,
        error: null,
        loaded: true,
        loading: false,
        fetchedAt: Date.now(),
      };
    } catch (err) {
      storeState = {
        templates: [],
        error: err instanceof Error ? err.message : "Could not load response templates.",
        loaded: true,
        loading: false,
        fetchedAt: 0,
      };
    } finally {
      inflight = null;
      emit();
    }
  })();

  return inflight;
}

export interface SaveTemplateInput {
  template_key?: string;
  title: string;
  body: string;
  suggested_status: "ACTIONED" | "DISMISSED";
  suggested_decision: ReviewDecision;
  is_active: boolean;
  sort_order: number;
}

export function useResponseTemplates(revision = 0) {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void refreshResponseTemplates(revision > 0);
  }, [revision]);

  const activeTemplates = useMemo(
    () => snap.templates.filter((t) => t.is_active),
    [snap.templates],
  );

  const createTemplate = useCallback(async (input: SaveTemplateInput): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await fetch("/api/vos-admin/reports/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not create template.");
      toast.success("Response template created.");
      await refreshResponseTemplates(true);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create template.");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  const updateTemplate = useCallback(
    async (templateId: number, patch: Partial<Omit<SaveTemplateInput, "template_key">>): Promise<boolean> => {
      setSaving(true);
      try {
        const res = await fetch(`/api/vos-admin/reports/templates/${templateId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(patch),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not update template.");
        toast.success("Response template updated.");
        await refreshResponseTemplates(true);
        return true;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not update template.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [],
  );

  const deleteTemplate = useCallback(async (templateId: number): Promise<boolean> => {
    setSaving(true);
    try {
      const res = await fetch(`/api/vos-admin/reports/templates/${templateId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not delete template.");
      toast.success("Response template deleted.");
      await refreshResponseTemplates(true);
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete template.");
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  return {
    templates: snap.templates,
    activeTemplates,
    error: snap.error,
    loading: snap.loading && !snap.loaded,
    saving,
    refresh: () => refreshResponseTemplates(true),
    createTemplate,
    updateTemplate,
    deleteTemplate,
  };
}
