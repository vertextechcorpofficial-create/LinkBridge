"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

interface CompanyFollowState {
  followerCount: number;
  isFollowing: boolean;
  notifyNewJobs: boolean;
  isMutual: boolean;
  loading: boolean;
  updating: boolean;
}

export function useCompanyFollow(companyId?: number | null, companyCode?: string | null) {
  const [state, setState] = useState<CompanyFollowState>({
    followerCount: 0,
    isFollowing: false,
    notifyNewJobs: true,
    isMutual: false,
    loading: false,
    updating: false,
  });

  const refresh = useCallback(async () => {
    if (!companyCode) return;
    setState((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch(
        `/api/public/companies/${encodeURIComponent(companyCode)}/followers`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = await res.json();
      setState((prev) => ({
        ...prev,
        followerCount: Number(json.follower_count ?? 0),
        isFollowing: Boolean(json.is_following),
        notifyNewJobs: json.notify_new_jobs !== false,
        isMutual: Boolean(json.is_mutual),
      }));
    } catch {
      // Ignore silent read failures
    } finally {
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, [companyCode]);

  useEffect(() => {
    void Promise.resolve().then(() => refresh());
  }, [refresh]);

  const toggleFollow = useCallback(async () => {
    if (!companyId || state.updating) return;

    const prev = state;
    const nextFollowing = !state.isFollowing;
    setState((s) => ({
      ...s,
      updating: true,
      isFollowing: nextFollowing,
      followerCount: Math.max(0, s.followerCount + (nextFollowing ? 1 : -1)),
      isMutual: nextFollowing ? s.isMutual : false,
    }));

    try {
      const res = nextFollowing
        ? await fetch("/api/freelancer/following", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ company_id: companyId }),
          })
        : await fetch(`/api/freelancer/following/${companyId}`, {
            method: "DELETE",
          });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState({ ...prev, updating: false });
        toast.error(json.error || "Please sign in as a freelancer to follow companies.");
        return;
      }

      setState((s) => ({
        ...s,
        updating: false,
        isFollowing: Boolean(json.following),
        isMutual: Boolean(json.is_mutual),
        followerCount:
          typeof json.follower_count === "number" ? json.follower_count : s.followerCount,
        notifyNewJobs:
          typeof json.notify_new_jobs === "boolean" ? json.notify_new_jobs : s.notifyNewJobs,
      }));
      toast.success(nextFollowing ? "Following company — you'll get new job alerts." : "Unfollowed company.");
    } catch {
      setState({ ...prev, updating: false });
      toast.error("Failed to update follow status.");
    }
  }, [companyId, state]);

  const toggleJobAlerts = useCallback(async () => {
    if (!companyId || !state.isFollowing || state.updating) return;
    const nextVal = !state.notifyNewJobs;
    setState((s) => ({ ...s, updating: true, notifyNewJobs: nextVal }));
    try {
      const res = await fetch(`/api/freelancer/following/${companyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notify_new_jobs: nextVal }),
      });
      if (!res.ok) {
        setState((s) => ({ ...s, updating: false, notifyNewJobs: !nextVal }));
        toast.error("Failed to update job alert preference.");
        return;
      }
      setState((s) => ({ ...s, updating: false }));
      toast.success(nextVal ? "New job alerts enabled." : "New job alerts muted.");
    } catch {
      setState((s) => ({ ...s, updating: false, notifyNewJobs: !nextVal }));
      toast.error("Failed to update job alert preference.");
    }
  }, [companyId, state.isFollowing, state.notifyNewJobs, state.updating]);

  return { ...state, toggleFollow, toggleJobAlerts, refresh };
}
