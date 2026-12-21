// src/modules/vos-admin/career-fairs/hooks/useAdminCareerFairs.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  AdminCareerFairEventStatus,
  AdminCareerFairEventWithStats,
  AdminCareerFairsListResponse,
  AdminCareerFairsSummary,
} from "../types/admin-career-fairs.types";
import type { CreateAdminPlatformEventInput } from "../types/admin-career-fairs.schema";

export function useAdminCareerFairs() {
  const [timeZone, setTimeZone] = useState<string>("Asia/Manila");
  const [events, setEvents] = useState<AdminCareerFairEventWithStats[]>([]);
  const [summary, setSummary] = useState<AdminCareerFairsSummary>({
    platformFairs: 0,
    schoolFairs: 0,
    activeOrUpcoming: 0,
    confirmedBooths: 0,
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/vos-admin/career-fairs", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as
        | (AdminCareerFairsListResponse & { error?: string })
        | null;
      if (!res.ok || !json) {
        throw new Error(json?.error ?? "Failed to load career fairs.");
      }
      if (json.timeZone) setTimeZone(json.timeZone);
      setEvents(json.events ?? []);
      if (json.summary) setSummary(json.summary);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load career fairs.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  const createPlatformEvent = useCallback(
    async (
      payload: CreateAdminPlatformEventInput
    ): Promise<AdminCareerFairEventWithStats | null> => {
      setIsSubmitting(true);
      try {
        const res = await fetch("/api/vos-admin/career-fairs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to create platform career fair.");
        toast.success(
          payload.initial_status === "PUBLISHED"
            ? "Platform career fair published."
            : "Platform career fair saved as draft."
        );
        await refresh();
        return json.event as AdminCareerFairEventWithStats;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to create platform career fair.");
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    [refresh]
  );

  const updatePlatformEvent = useCallback(
    async (
      eventId: number,
      details: Record<string, unknown>
    ): Promise<AdminCareerFairEventWithStats | null> => {
      setIsSubmitting(true);
      try {
        const res = await fetch(`/api/vos-admin/career-fairs/${eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update_details", ...details }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to update career fair.");
        const updated = json.event as AdminCareerFairEventWithStats;
        setEvents((prev) => prev.map((e) => (e.event_id === eventId ? updated : e)));
        toast.success("Platform career fair updated.");
        return updated;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to update career fair.");
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const transitionEventStatus = useCallback(
    async (
      eventId: number,
      targetStatus: AdminCareerFairEventStatus,
      cancelReason?: string
    ): Promise<AdminCareerFairEventWithStats | null> => {
      setIsSubmitting(true);
      try {
        const res = await fetch(`/api/vos-admin/career-fairs/${eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "transition_status",
            target_status: targetStatus,
            cancel_reason: cancelReason ?? null,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to update event status.");
        toast.success(`Event moved to ${targetStatus.replaceAll("_", " ")}.`);
        await refresh();
        return json.event as AdminCareerFairEventWithStats;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to update event status.");
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    [refresh]
  );

  return {
    timeZone,
    events,
    summary,
    isLoading,
    isSubmitting,
    error,
    refresh,
    createPlatformEvent,
    updatePlatformEvent,
    transitionEventStatus,
  };
}
