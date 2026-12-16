"use client";

import { useEffect, useRef } from "react";
import { useRealtime } from "@/modules/shared/providers/RealtimeProvider";

/**
 * Triggers a debounced background refresh when `vs_gemini_requests` receives
 * realtime events, deferring updates while the tab is hidden until focus returns.
 */
export function useGeminiRealtimeRefresh(
  onRefresh: () => void | Promise<void>,
  debounceMs = 1000
) {
  const { subscribe } = useRealtime();
  const refreshRef = useRef(onRefresh);

  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingWhileHidden = false;

    const scheduleRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void refreshRef.current();
      }, debounceMs);
    };

    const unsubscribe = subscribe("vs_gemini_requests", () => {
      if (document.hidden) {
        pendingWhileHidden = true;
        return;
      }
      scheduleRefresh();
    });

    const handleVisibilityChange = () => {
      if (!document.hidden && pendingWhileHidden) {
        pendingWhileHidden = false;
        void refreshRef.current();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (debounceTimer) clearTimeout(debounceTimer);
    };
  }, [subscribe, debounceMs]);
}
