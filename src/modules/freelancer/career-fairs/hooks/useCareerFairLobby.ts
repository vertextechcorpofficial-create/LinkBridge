// src/modules/freelancer/career-fairs/hooks/useCareerFairLobby.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { FreelancerCareerFairLobbyResponse } from "../types/freelancer-career-fairs.types";

export function useCareerFairLobby(eventId: string) {
  const [lobby, setLobby] = useState<FreelancerCareerFairLobbyResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!eventId) {
      setError("Invalid event ID.");
      setIsLoading(false);
      return;
    }
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch(
        `/api/freelancer/career-fairs/${encodeURIComponent(eventId)}`,
        { cache: "no-store" }
      );
      const json = (await res.json().catch(() => null)) as
        | (FreelancerCareerFairLobbyResponse & { error?: string })
        | null;
      if (!res.ok || !json) {
        throw new Error(json?.error ?? "Unable to load career fair lobby.");
      }
      setLobby(json);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Unable to load career fair lobby."
      );
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    queueMicrotask(() => {
      void refresh();
    });
  }, [refresh]);

  const submitRsvpAction = useCallback(
    async (action: "register" | "cancel" | "check_in"): Promise<boolean> => {
      if (!eventId) return false;
      setIsSubmitting(true);
      try {
        const res = await fetch(
          `/api/freelancer/career-fairs/${encodeURIComponent(eventId)}/rsvp`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          }
        );
        const json = (await res.json().catch(() => null)) as
          | (FreelancerCareerFairLobbyResponse & { error?: string })
          | null;
        if (!res.ok || !json) {
          throw new Error(json?.error ?? "Failed to update your RSVP.");
        }
        setLobby(json);
        if (action === "check_in") {
          toast.success("Checked in! Your event attendance has been recorded.");
        } else if (action === "register") {
          toast.success("RSVP confirmed! Event links are now unlocked.");
        } else {
          toast.success("Your RSVP has been cancelled.");
        }
        return true;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to update your RSVP.");
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [eventId]
  );

  return {
    lobby,
    isLoading,
    isSubmitting,
    error,
    refresh,
    submitRsvpAction,
  };
}
