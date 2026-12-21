"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

interface FollowEntry {
  freelancer_user_id: number;
  is_mutual: boolean;
}

export function useFreelancerFollow() {
  const [followingMap, setFollowingMap] = useState<Map<number, boolean>>(new Map());
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchFollowing = useCallback(async () => {
    try {
      const res = await fetch("/api/client/following", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      const map = new Map<number, boolean>();
      for (const item of (json.following ?? []) as FollowEntry[]) {
        map.set(Number(item.freelancer_user_id), Boolean(item.is_mutual));
      }
      setFollowingMap(map);
    } catch {
      // Ignore silent failures
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchFollowing());
  }, [fetchFollowing]);

  const isFollowing = useCallback(
    (userId: number) => followingMap.has(Number(userId)),
    [followingMap]
  );

  const isMutual = useCallback(
    (userId: number) => Boolean(followingMap.get(Number(userId))),
    [followingMap]
  );

  const toggleFollow = useCallback(
    async (userId: number) => {
      const uid = Number(userId);
      if (!uid || updatingId === uid) return;

      const wasFollowing = followingMap.has(uid);
      const prevMap = new Map(followingMap);
      setUpdatingId(uid);

      // Optimistic update
      setFollowingMap((current) => {
        const next = new Map(current);
        if (wasFollowing) next.delete(uid);
        else next.set(uid, false);
        return next;
      });

      try {
        const res = wasFollowing
          ? await fetch(`/api/client/following/${uid}`, { method: "DELETE" })
          : await fetch("/api/client/following", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ freelancer_user_id: uid }),
            });

        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setFollowingMap(prevMap);
          toast.error(json.error || "Failed to update follow status.");
          return;
        }

        if (!wasFollowing) {
          setFollowingMap((current) => {
            const next = new Map(current);
            next.set(uid, Boolean(json.is_mutual));
            return next;
          });
        }
        toast.success(wasFollowing ? "Unfollowed talent." : "Following talent.");
      } catch {
        setFollowingMap(prevMap);
        toast.error("Failed to update follow status.");
      } finally {
        setUpdatingId(null);
      }
    },
    [followingMap, updatingId]
  );

  return { isFollowing, isMutual, toggleFollow, updatingId, refresh: fetchFollowing };
}
