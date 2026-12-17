// src/modules/school-admin/career-fairs/hooks/useEventEmployerBooths.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  CareerFairBoothItem,
  CareerFairEmployerInviteItem,
  CareerFairMeetingFormat,
  CareerFairQueueMode,
  VerifiedEmployerCandidate,
} from "../types/career-fairs.types";

/**
 * Manages employer booth invitations, verified employer search, and booth approval/withdrawal
 * for a selected career fair event.
 */
export function useEventEmployerBooths(
  eventId: number | null,
  onStatsMutated?: () => Promise<void> | void
) {
  const [booths, setBooths] = useState<CareerFairBoothItem[]>([]);
  const [invites, setInvites] = useState<CareerFairEmployerInviteItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [candidates, setCandidates] = useState<VerifiedEmployerCandidate[]>([]);
  const [isSearchingEmployers, setIsSearchingEmployers] = useState<boolean>(false);

  const refreshBooths = useCallback(async () => {
    if (!eventId) {
      setBooths([]);
      setInvites([]);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/school-admin/career-fairs/${eventId}/booths`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Failed to load employer booths.");
      setBooths((json?.booths ?? []) as CareerFairBoothItem[]);
      setInvites((json?.invites ?? []) as CareerFairEmployerInviteItem[]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load employer booths.");
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void refreshBooths();
    });
    return () => {
      active = false;
    };
  }, [refreshBooths]);

  const searchEmployers = useCallback(
    async (search?: string) => {
      if (!eventId) return;
      setIsSearchingEmployers(true);
      try {
        const params = new URLSearchParams({ event_id: String(eventId) });
        if (search?.trim()) params.set("search", search.trim());
        const res = await fetch(
          `/api/school-admin/career-fairs/verified-employers?${params.toString()}`,
          { cache: "no-store" }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to search verified employers.");
        setCandidates((json?.employers ?? []) as VerifiedEmployerCandidate[]);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to search employers.");
      } finally {
        setIsSearchingEmployers(false);
      }
    },
    [eventId]
  );

  const inviteEmployers = useCallback(
    async (payload: {
      company_ids: number[];
      invitation_note?: string | null;
      meeting_format?: CareerFairMeetingFormat;
      queue_mode?: CareerFairQueueMode;
    }): Promise<boolean> => {
      if (!eventId) return false;
      setIsMutating(true);
      try {
        const res = await fetch(`/api/school-admin/career-fairs/${eventId}/booths`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to invite employers.");
        setBooths((json?.booths ?? []) as CareerFairBoothItem[]);
        setInvites((json?.invites ?? []) as CareerFairEmployerInviteItem[]);
        toast.success(
          `Invited ${json?.invitedCount ?? payload.company_ids.length} verified employer(s).`
        );
        await onStatsMutated?.();
        return true;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to invite employers.");
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [eventId, onStatsMutated]
  );

  const reviewBooth = useCallback(
    async (
      boothId: number,
      payload: {
        action: "approve" | "withdraw" | "update_location";
        onsite_booth_location?: string | null;
        review_remarks?: string | null;
        withdrawal_reason?: string | null;
      }
    ): Promise<boolean> => {
      if (!eventId) return false;
      setIsMutating(true);
      try {
        const res = await fetch(
          `/api/school-admin/career-fairs/${eventId}/booths/${boothId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to update booth.");
        setBooths((json?.booths ?? []) as CareerFairBoothItem[]);
        toast.success(
          payload.action === "approve"
            ? "Employer booth approved."
            : payload.action === "withdraw"
            ? "Employer booth marked as withdrawn."
            : "Booth location updated."
        );
        await onStatsMutated?.();
        return true;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to update booth.");
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [eventId, onStatsMutated]
  );

  const revokeInvite = useCallback(
    async (inviteId: number): Promise<boolean> => {
      if (!eventId) return false;
      setIsMutating(true);
      try {
        const res = await fetch(
          `/api/school-admin/career-fairs/${eventId}/invites/${inviteId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "revoke" }),
          }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to revoke invitation.");
        setInvites((json?.invites ?? []) as CareerFairEmployerInviteItem[]);
        toast.success("Employer invitation revoked.");
        return true;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to revoke invitation.");
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [eventId]
  );

  return {
    booths,
    invites,
    candidates,
    isLoading,
    isMutating,
    isSearchingEmployers,
    error,
    refreshBooths,
    searchEmployers,
    inviteEmployers,
    reviewBooth,
    revokeInvite,
  };
}
