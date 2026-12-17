// src/modules/school-admin/career-fairs/hooks/useSchoolCareerFairs.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  CareerFairEventStatus,
  CareerFairEventWithStats,
  SchoolCareerFairsListResponse,
  SchoolGateStatus,
} from "../types/career-fairs.types";
import type { CreateCareerFairEventInput } from "../types/career-fairs.schema";

/**
 * Manages the School Admin's career fair event list, school gate state,
 * and CRUD / lifecycle status transition mutations.
 */
export function useSchoolCareerFairs() {
  const [timeZone, setTimeZone] = useState<string>("Asia/Manila");
  const [schoolGate, setSchoolGate] = useState<SchoolGateStatus | null>(null);
  const [events, setEvents] = useState<CareerFairEventWithStats[]>([]);
  const [availableCourses, setAvailableCourses] = useState<
    Array<{ school_course_id: number; course_name: string; course_code: string | null }>
  >([]);
  const [availableSchoolYears, setAvailableSchoolYears] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/school-admin/career-fairs", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as
        | (SchoolCareerFairsListResponse & { error?: string })
        | null;

      if (!res.ok || !json) {
        throw new Error(json?.error ?? "Failed to load career fairs.");
      }

      if (json.timeZone) setTimeZone(json.timeZone);
      setSchoolGate(json.schoolGate);
      setEvents(json.events ?? []);
      setAvailableCourses(json.availableCourses ?? []);
      setAvailableSchoolYears(json.availableSchoolYears ?? []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to load career fairs.";
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void refresh();
    });
    return () => {
      active = false;
    };
  }, [refresh]);

  const createEvent = useCallback(
    async (payload: CreateCareerFairEventInput): Promise<CareerFairEventWithStats | null> => {
      setIsSubmitting(true);
      try {
        const res = await fetch("/api/school-admin/career-fairs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error ?? "Failed to create career fair.");
        }
        const created = json.event as CareerFairEventWithStats;
        setEvents((prev) => [created, ...prev]);
        toast.success(
          created.event_status === "PUBLISHED"
            ? "Career fair published."
            : "Career fair saved as draft."
        );
        return created;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to create career fair.";
        toast.error(msg);
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const updateEventDetails = useCallback(
    async (
      eventId: number,
      details: Record<string, unknown>
    ): Promise<CareerFairEventWithStats | null> => {
      setIsSubmitting(true);
      try {
        const res = await fetch(`/api/school-admin/career-fairs/${eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "update_details", ...details }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error ?? "Failed to update career fair.");
        }
        const updated = json.event as CareerFairEventWithStats;
        setEvents((prev) => prev.map((e) => (e.event_id === eventId ? updated : e)));
        toast.success("Career fair details updated.");
        return updated;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to update career fair.";
        toast.error(msg);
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
      targetStatus: CareerFairEventStatus,
      cancelReason?: string
    ): Promise<CareerFairEventWithStats | null> => {
      setIsSubmitting(true);
      try {
        const res = await fetch(`/api/school-admin/career-fairs/${eventId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "transition_status",
            target_status: targetStatus,
            cancel_reason: cancelReason ?? null,
          }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(json?.error ?? "Failed to update event status.");
        }
        const updated = json.event as CareerFairEventWithStats;
        setEvents((prev) => prev.map((e) => (e.event_id === eventId ? updated : e)));
        toast.success(`Event moved to ${targetStatus.replaceAll("_", " ")}.`);
        return updated;
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to update event status.";
        toast.error(msg);
        return null;
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  return {
    timeZone,
    schoolGate,
    events,
    availableCourses,
    availableSchoolYears,
    isLoading,
    isSubmitting,
    error,
    refresh,
    createEvent,
    updateEventDetails,
    transitionEventStatus,
  };
}
