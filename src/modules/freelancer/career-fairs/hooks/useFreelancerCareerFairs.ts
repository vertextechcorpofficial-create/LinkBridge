// src/modules/freelancer/career-fairs/hooks/useFreelancerCareerFairs.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  FreelancerCareerFairHubItem,
  FreelancerCareerFairsHubResponse,
  FreelancerCareerFairsHubSummary,
} from "../types/freelancer-career-fairs.types";

const EMPTY_SUMMARY: FreelancerCareerFairsHubSummary = {
  totalEligible: 0,
  myRsvps: 0,
  invitedPending: 0,
  liveNow: 0,
};

export function useFreelancerCareerFairs() {
  const [timeZone, setTimeZone] = useState<string>("Asia/Manila");
  const [events, setEvents] = useState<FreelancerCareerFairHubItem[]>([]);
  const [summary, setSummary] = useState<FreelancerCareerFairsHubSummary>(EMPTY_SUMMARY);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    setIsLoading(true);
    try {
      const res = await fetch("/api/freelancer/career-fairs", { cache: "no-store" });
      const json = (await res.json().catch(() => null)) as
        | (FreelancerCareerFairsHubResponse & { error?: string })
        | null;
      if (!res.ok || !json) {
        throw new Error(json?.error ?? "Failed to load career fairs.");
      }
      if (json.timeZone) setTimeZone(json.timeZone);
      setEvents(json.events ?? []);
      setSummary(json.summary ?? EMPTY_SUMMARY);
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

  return {
    timeZone,
    events,
    summary,
    isLoading,
    error,
    refresh,
  };
}
