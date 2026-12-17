// src/modules/school-admin/career-fairs/hooks/useEventStudentCohorts.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  StudentCohortFilterInput,
  StudentCohortOverview,
} from "../types/career-fairs.types";

/**
 * Manages registered-student cohort previewing, invitation dispatch, and turnout stats
 * for a selected career fair event.
 */
export function useEventStudentCohorts(
  eventId: number | null,
  onStatsMutated?: () => Promise<void> | void
) {
  const [overview, setOverview] = useState<StudentCohortOverview | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(
    async (filter?: StudentCohortFilterInput) => {
      if (!eventId) {
        setOverview(null);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (filter?.course_ids !== undefined) {
          params.set("course_ids", (filter.course_ids ?? []).join(","));
        }
        if (filter?.school_years !== undefined) {
          params.set("school_years", (filter.school_years ?? []).join(","));
        }
        if (filter?.include_alumni !== undefined) {
          params.set("include_alumni", String(filter.include_alumni));
        }

        const qs = params.toString();
        const url = `/api/school-admin/career-fairs/${eventId}/cohorts${qs ? `?${qs}` : ""}`;
        const res = await fetch(url, { cache: "no-store" });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to load student cohort overview.");
        setOverview(json.overview as StudentCohortOverview);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "Failed to load student cohort overview.");
      } finally {
        setIsLoading(false);
      }
    },
    [eventId]
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadOverview();
    });
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const dispatchInvites = useCallback(
    async (filter?: StudentCohortFilterInput): Promise<boolean> => {
      if (!eventId) return false;
      setIsDispatching(true);
      try {
        const res = await fetch(`/api/school-admin/career-fairs/${eventId}/cohorts`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(filter ?? {}),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to invite student cohort.");
        setOverview(json.overview as StudentCohortOverview);
        const invited = Number(json.newlyInvitedCount ?? 0);
        toast.success(
          invited > 0
            ? `Sent invitations to ${invited} registered student(s).`
            : "All matching registered students have already been invited."
        );
        await onStatsMutated?.();
        return true;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to invite student cohort.");
        return false;
      } finally {
        setIsDispatching(false);
      }
    },
    [eventId, onStatsMutated]
  );

  return {
    overview,
    isLoading,
    isDispatching,
    error,
    loadOverview,
    dispatchInvites,
  };
}
