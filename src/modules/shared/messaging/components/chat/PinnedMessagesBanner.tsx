"use client";

// src/modules/shared/messaging/components/chat/PinnedMessagesBanner.tsx

import React from "react";
import { ChevronLeft, ChevronRight, Pin } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";

export interface PinnedBannerMessage {
  message_id: number;
  message_content?: string | null;
  attachments?: Array<{
    file_name?: string | null;
    mime_type?: string | null;
  }>;
}

interface PinnedMessagesBannerProps {
  pinnedMessages: PinnedBannerMessage[];
  activeIndex: number;
  onPrev: () => void;
  onNext: () => void;
  onJumpToMessage: (messageId: number) => void;
  onViewAll: () => void;
}

export function PinnedMessagesBanner({
  pinnedMessages,
  activeIndex,
  onPrev,
  onNext,
  onJumpToMessage,
  onViewAll,
}: PinnedMessagesBannerProps) {
  if (pinnedMessages.length === 0) return null;

  const safeIndex = activeIndex % pinnedMessages.length;
  const currentPinned = pinnedMessages[safeIndex];
  if (!currentPinned) return null;

  const previewText =
    currentPinned.message_content ||
    (currentPinned.attachments?.[0]?.file_name
      ? `${currentPinned.attachments[0].mime_type?.startsWith("image/") ? "📷" : "📎"} ${currentPinned.attachments[0].file_name}`
      : "Attachment");

  return (
    <div className="flex shrink-0 items-center justify-between border-b border-amber-200/60 bg-amber-50/80 px-4 py-2 text-xs text-amber-900 backdrop-blur-xs dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
      <button
        type="button"
        onClick={() => onJumpToMessage(currentPinned.message_id)}
        className="flex min-w-0 flex-1 items-center gap-2 text-left hover:underline cursor-pointer"
      >
        <Pin className="h-3.5 w-3.5 shrink-0 fill-amber-500 text-amber-600 dark:text-amber-400" />
        <span className="font-semibold text-[11px] text-amber-800 dark:text-amber-300 shrink-0">
          {pinnedMessages.length === 1
            ? "Pinned message:"
            : `Pinned (${safeIndex + 1}/${pinnedMessages.length}):`}
        </span>
        <AnimatePresence mode="wait">
          <motion.span
            key={currentPinned.message_id}
            initial={{ opacity: 0, y: -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 3 }}
            transition={{ duration: 0.15 }}
            className="truncate text-[11px] opacity-90"
          >
            {previewText}
          </motion.span>
        </AnimatePresence>
      </button>
      <div className="flex items-center gap-1 shrink-0 ml-2">
        {pinnedMessages.length > 1 && (
          <div className="flex items-center">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPrev();
              }}
              title="Previous pinned message"
              aria-label="Previous pinned message"
              className="p-1 rounded-md text-amber-700 hover:bg-amber-100/80 dark:text-amber-300 dark:hover:bg-amber-900/50 transition cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNext();
              }}
              title="Next pinned message"
              aria-label="Next pinned message"
              className="p-1 rounded-md text-amber-700 hover:bg-amber-100/80 dark:text-amber-300 dark:hover:bg-amber-900/50 transition cursor-pointer"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={onViewAll}
          className="rounded-lg px-2 py-0.5 text-[10px] font-semibold text-amber-700 hover:bg-amber-100/80 dark:text-amber-300 dark:hover:bg-amber-900/50 transition cursor-pointer"
        >
          View all
        </button>
      </div>
    </div>
  );
}
