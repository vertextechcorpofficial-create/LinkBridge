"use client";

// src/modules/shared/messaging/components/chat/chat-helpers.tsx

import React from "react";
import { cn } from "@/lib/utils";

export interface SystemEventMessageLike {
  message_id: number;
  message_type?: string | null;
  system_message?: {
    event_type?: string | null;
  } | null;
}

/** Keep only the most recent INTERVIEW_UPDATED system card in a thread. */
export function filterLatestInterviewCards<T extends SystemEventMessageLike>(
  msgs: T[]
): T[] {
  let latestId: number | null = null;
  for (const m of msgs) {
    if (
      m.message_type === "SYSTEM" &&
      m.system_message?.event_type === "INTERVIEW_UPDATED"
    ) {
      if (latestId === null || m.message_id > latestId) {
        latestId = m.message_id;
      }
    }
  }
  return msgs.filter(
    (m) =>
      !(
        m.message_type === "SYSTEM" &&
        m.system_message?.event_type === "INTERVIEW_UPDATED"
      ) || m.message_id === latestId
  );
}

export function UnreadDivider({ count }: { count: number }) {
  return (
    <div
      className="my-3 flex select-none items-center gap-3 px-2"
      role="separator"
    >
      <div className="h-px flex-1 bg-indigo-200 dark:bg-indigo-900" />
      <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
        {count} new {count === 1 ? "message" : "messages"}
      </span>
      <div className="h-px flex-1 bg-indigo-200 dark:bg-indigo-900" />
    </div>
  );
}

export function MessagesSkeleton() {
  const rows: Array<["left" | "right", string]> = [
    ["left", "w-48"],
    ["left", "w-64"],
    ["right", "w-40"],
    ["left", "w-56"],
    ["right", "w-52"],
  ];
  return (
    <div
      className="flex flex-1 animate-pulse flex-col justify-end gap-3"
      aria-hidden="true"
    >
      {rows.map(([side, width], i) => (
        <div
          key={i}
          className={cn(
            "flex",
            side === "right" ? "justify-end" : "justify-start"
          )}
        >
          <div
            className={cn(
              "h-9 max-w-[75%] rounded-2xl",
              width,
              side === "right"
                ? "bg-indigo-200/60 dark:bg-indigo-900/40"
                : "bg-zinc-200 dark:bg-zinc-800"
            )}
          />
        </div>
      ))}
    </div>
  );
}
