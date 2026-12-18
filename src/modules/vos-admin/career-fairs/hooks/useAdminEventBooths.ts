// src/modules/vos-admin/career-fairs/hooks/useAdminEventBooths.ts
"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type {
  AdminCareerFairBoothItem,
  AdminCareerFairEmployerInviteItem,
  AdminCareerFairMeetingFormat,
  AdminCareerFairQueueMode,
  AdminVerifiedEmployerCandidate,
} from "../types/admin-career-fairs.types";

export function useAdminEventBooths(
  eventId: number | null,
  onStatsMutated?: () => Promise<void> | void
) {
  const [booths, setBooths] = useState<AdminCareerFairBoothItem[]>([]);
  const [invites, setInvites] = useState<AdminCareerFairEmployerInviteItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [candidates, setCandidates] = useState<AdminVerifiedEmployerCandidate[]>([]);
  const [isSearchingEmployers, setIsSearchingEmployers] = useState<boolean>(false);

  const refreshBooths = useCallback(async () => {
    if (!eventId) {
      setBooths([]);
      setInvites([]);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`/api/vos-admin/career-fairs/${eventId}/booths`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) throw new Error(json?.error ?? "Failed to load employer booths.");
      setBooths((json?.booths ?? []) as AdminCareerFairBoothItem[]);
      setInvites((json?.invites ?? []) as AdminCareerFairEmployerInviteItem[]);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to load employer booths.");
    } finally {
      setIsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    queueMicrotask(() => {
      void refreshBooths();
    });
  }, [refreshBooths]);

  const searchEmployers = useCallback(
    async (search?: string) => {
      if (!eventId) return;
      setIsSearchingEmployers(true);
      try {
        const params = new URLSearchParams({ event_id: String(eventId) });
        if (search?.trim()) params.set("search", search.trim());
        const res = await fetch(
          `/api/vos-admin/career-fairs/verified-employers?${params.toString()}`,
          { cache: "no-store" }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to search verified employers.");
        setCandidates((json?.employers ?? []) as AdminVerifiedEmployerCandidate[]);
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
      meeting_format?: AdminCareerFairMeetingFormat;
      queue_mode?: AdminCareerFairQueueMode;
    }): Promise<boolean> => {
      if (!eventId) return false;
      setIsMutating(true);
      try {
        const res = await fetch(`/api/vos-admin/career-fairs/${eventId}/booths`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to invite employers.");
        setBooths((json?.booths ?? []) as AdminCareerFairBoothItem[]);
        setInvites((json?.invites ?? []) as AdminCareerFairEmployerInviteItem[]);
        toast.success(`Invited ${json?.invitedCount ?? payload.company_ids.length} verified employer(s).`);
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
        withdrawal_reason?: string | null;
      }
    ): Promise<boolean> => {
      if (!eventId) return false;
      setIsMutating(true);
      try {
        const res = await fetch(
          `/api/vos-admin/career-fairs/${eventId}/booths/${boothId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to update booth.");
        setBooths((json?.booths ?? []) as AdminCareerFairBoothItem[]);
        toast.success(
          payload.action === "approve"
            ? "Employer booth approved."
            : "Employer booth marked as withdrawn."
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
          `/api/vos-admin/career-fairs/${eventId}/invites/${inviteId}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "revoke" }),
          }
        );
        const json = await res.json().catch(() => null);
        if (!res.ok) throw new Error(json?.error ?? "Failed to revoke invitation.");
        setInvites((json?.invites ?? []) as AdminCareerFairEmployerInviteItem[]);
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
    refreshBooths,
    searchEmployers,
    inviteEmployers,
    reviewBooth,
    revokeInvite,
  };
}
