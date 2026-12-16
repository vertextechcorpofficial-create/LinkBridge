"use client";

// src/modules/client/messaging/hooks/useReplyTemplates.ts

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  type ReplyTemplateItem,
  type ReplyTemplateRecord,
  toCustomTemplateItem,
} from "../utils/reply-templates";

const API_BASE = "/api/client/messaging/templates";
const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  items: ReplyTemplateItem[];
  fetchedAt: number;
}

let cachedTemplates: CacheEntry | null = null;
let inflightRequest: Promise<ReplyTemplateItem[]> | null = null;

async function parseError(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { error?: unknown };
    if (typeof data?.error === "string" && data.error.trim()) {
      return data.error.trim();
    }
  } catch {
    /* ignore non-JSON body */
  }
  return fallback;
}

async function fetchTemplatesFromServer(): Promise<ReplyTemplateItem[]> {
  if (inflightRequest) return inflightRequest;

  inflightRequest = (async () => {
    const res = await fetch(API_BASE, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(await parseError(res, "Could not load saved reply templates."));
    }
    const data = (await res.json()) as { templates?: ReplyTemplateRecord[] };
    const rows = Array.isArray(data?.templates) ? data.templates : [];
    const items = rows.map(toCustomTemplateItem);
    cachedTemplates = { items, fetchedAt: Date.now() };
    return items;
  })();

  try {
    return await inflightRequest;
  } finally {
    inflightRequest = null;
  }
}

export function useReplyTemplates() {
  const [customTemplates, setCustomTemplates] = useState<ReplyTemplateItem[]>(
    () => cachedTemplates?.items ?? []
  );
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const isFresh =
      cachedTemplates !== null && Date.now() - cachedTemplates.fetchedAt < CACHE_TTL_MS;
    if (isFresh) return;

    let cancelled = false;
    void fetchTemplatesFromServer()
      .then((items) => {
        if (!cancelled) {
          setCustomTemplates(items);
          setLoadError(null);
        }
      })
      .catch(() => {
        /* Silent preload failure; opening the modal surfaces any persistent error */
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const ensureLoaded = useCallback(async (force = false) => {
    const isFresh =
      !force &&
      cachedTemplates !== null &&
      Date.now() - cachedTemplates.fetchedAt < CACHE_TTL_MS;

    if (isFresh && cachedTemplates) {
      setCustomTemplates(cachedTemplates.items);
      setLoadError(null);
      return;
    }

    setLoading(true);
    setLoadError(null);
    try {
      const items = await fetchTemplatesFromServer();
      setCustomTemplates(items);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Could not load saved reply templates.";
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  const createTemplate = useCallback(
    async (title: string, body: string): Promise<ReplyTemplateItem | null> => {
      setSaving(true);
      try {
        const res = await fetch(API_BASE, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, body }),
        });
        if (!res.ok) {
          toast.error(await parseError(res, "Could not save reply template."));
          return null;
        }
        const data = (await res.json()) as { template?: ReplyTemplateRecord };
        if (!data?.template) {
          toast.error("Template was saved, but the response was incomplete.");
          return null;
        }
        const created = toCustomTemplateItem(data.template);
        setCustomTemplates((prev) => {
          const next = [created, ...prev];
          cachedTemplates = { items: next, fetchedAt: Date.now() };
          return next;
        });
        setLoadError(null);
        toast.success(`Saved "${created.title}"`);
        return created;
      } catch {
        toast.error("Network error while saving reply template.");
        return null;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const updateTemplate = useCallback(
    async (
      templateId: number,
      title: string,
      body: string
    ): Promise<ReplyTemplateItem | null> => {
      setSaving(true);
      try {
        const res = await fetch(`${API_BASE}/${templateId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, body }),
        });
        if (!res.ok) {
          toast.error(await parseError(res, "Could not update reply template."));
          return null;
        }
        const data = (await res.json()) as { template?: ReplyTemplateRecord };
        if (!data?.template) {
          toast.error("Template was updated, but the response was incomplete.");
          return null;
        }
        const updated = toCustomTemplateItem(data.template);
        setCustomTemplates((prev) => {
          const next = prev.map((item) =>
            item.templateId === templateId ? updated : item
          );
          cachedTemplates = { items: next, fetchedAt: Date.now() };
          return next;
        });
        toast.success(`Updated "${updated.title}"`);
        return updated;
      } catch {
        toast.error("Network error while updating reply template.");
        return null;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const deleteTemplate = useCallback(async (templateId: number, title: string): Promise<boolean> => {
    setDeletingId(templateId);
    try {
      const res = await fetch(`${API_BASE}/${templateId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error(await parseError(res, "Could not delete reply template."));
        return false;
      }
      setCustomTemplates((prev) => {
        const next = prev.filter((item) => item.templateId !== templateId);
        cachedTemplates = { items: next, fetchedAt: Date.now() };
        return next;
      });
      toast.success(`Deleted "${title}"`);
      return true;
    } catch {
      toast.error("Network error while deleting reply template.");
      return false;
    } finally {
      setDeletingId(null);
    }
  }, []);

  return {
    customTemplates,
    loading,
    saving,
    deletingId,
    loadError,
    ensureLoaded,
    createTemplate,
    updateTemplate,
    deleteTemplate,
  };
}
