"use client";

// src/modules/shared/messaging/components/chat/LoadOlderMessagesButton.tsx

import React from "react";
import { ChevronUp, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface LoadOlderMessagesButtonProps {
  loadingOlder?: boolean;
  onLoadOlder: () => void;
  accent?: "indigo" | "primary";
}

export function LoadOlderMessagesButton({
  loadingOlder = false,
  onLoadOlder,
  accent = "primary",
}: LoadOlderMessagesButtonProps) {
  const iconColor = accent === "indigo" ? "text-indigo-500" : "text-primary";

  return (
    <div className="mb-3 flex justify-center">
      <button
        type="button"
        onClick={onLoadOlder}
        disabled={loadingOlder}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm md:text-xs font-semibold shadow-2xs transition disabled:opacity-50 max-md:min-h-10 cursor-pointer",
          accent === "indigo"
            ? "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700/60"
            : "border-border/60 bg-card text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        )}
      >
        {loadingOlder ? (
          <>
            <Loader2 className={cn("h-3.5 w-3.5 animate-spin", iconColor)} />
            <span>Loading older messages...</span>
          </>
        ) : (
          <>
            <ChevronUp className={cn("h-3.5 w-3.5", iconColor)} />
            <span>Load older messages</span>
          </>
        )}
      </button>
    </div>
  );
}
