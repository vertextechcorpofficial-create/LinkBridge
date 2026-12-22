"use client";

import React, { useEffect } from "react";
import { useSearchParams } from "next/navigation";

function sanitizeSameOriginRedirect(value: string): string | null {
  if (!value || value.includes("\\")) {
    return null;
  }
  try {
    const parsed = new URL(value, window.location.origin);
    if (parsed.origin !== window.location.origin) return null;
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

export function PopupCallbackContent() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const status = searchParams.get("status") || "success";
    const provider = searchParams.get("provider") || "";
    const flow = searchParams.get("flow") || "";
    const rawRedirectUrl = searchParams.get("redirectUrl") || "";
    const safeRedirectUrl = sanitizeSameOriginRedirect(rawRedirectUrl);
    const error = searchParams.get("error") || "";
    const notice = searchParams.get("notice") || "";

    const payload = {
      type: "OAUTH_RESPONSE",
      status,
      provider,
      flow,
      redirectUrl: safeRedirectUrl || "",
      error,
      notice,
    };

    const runDirectFallback = () => {
      if (status === "cancelled") {
        window.location.href = `/cancelled?provider=${encodeURIComponent(provider)}&flow=${encodeURIComponent(flow)}`;
      } else if (status === "error") {
        const base = flow === "signup" ? "/signup" : "/login";
        window.location.href = error
          ? `${base}?error=${encodeURIComponent(error)}`
          : base;
      } else if (safeRedirectUrl) {
        window.location.href = safeRedirectUrl;
      } else {
        window.location.href = "/";
      }
    };

    // Fast path: opened inside a popup with an active opener
    if (window.opener && window.opener !== window) {
      window.opener.postMessage(payload, window.location.origin);

      // Give postMessage a tick to be delivered before closing
      const timer = setTimeout(() => {
        try {
          window.close();
        } catch {
          // Ignore close errors if browser prevents it
        }
      }, 100);

      return () => clearTimeout(timer);
    }

    // Fallback when COOP severs window.opener: notify the original tab via same-origin BroadcastChannel
    if (typeof BroadcastChannel !== "undefined") {
      try {
        const channel = new BroadcastChannel("vos_sync_oauth_popup");
        let acknowledged = false;

        const fallbackTimer = setTimeout(() => {
          if (acknowledged) return;
          try {
            channel.close();
          } catch {
            // Ignore close errors
          }
          runDirectFallback();
        }, 350);

        channel.onmessage = (event: MessageEvent) => {
          if (event.data?.type !== "OAUTH_RESPONSE_ACK") return;
          acknowledged = true;
          clearTimeout(fallbackTimer);
          try {
            channel.close();
          } catch {
            // Ignore close errors
          }
          try {
            window.close();
          } catch {
            // Ignore close errors if browser prevents it
          }
        };

        channel.postMessage(payload);

        return () => {
          clearTimeout(fallbackTimer);
          try {
            channel.close();
          } catch {
            // Ignore close errors
          }
        };
      } catch {
        runDirectFallback();
        return;
      }
    }

    // Fallback if accessed as a direct tab without BroadcastChannel support
    runDirectFallback();
  }, [searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground p-4">
      <div className="text-center space-y-3">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent mx-auto" />
        <p className="text-sm text-muted-foreground font-medium">Finalizing authentication...</p>
      </div>
    </div>
  );
}
