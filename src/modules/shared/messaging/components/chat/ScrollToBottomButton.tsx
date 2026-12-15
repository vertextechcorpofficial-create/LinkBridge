"use client";

// src/modules/shared/messaging/components/chat/ScrollToBottomButton.tsx

import React from "react";
import { ArrowDown } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ScrollToBottomButtonProps {
  visible: boolean;
  newCount: number;
  onClick: () => void;
  className?: string;
  accent?: "indigo" | "primary";
}

export function ScrollToBottomButton({
  visible,
  newCount,
  onClick,
  className,
  accent = "primary",
}: ScrollToBottomButtonProps) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.button
          type="button"
          initial={{ opacity: 0, scale: 0.9, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 8 }}
          onClick={onClick}
          aria-label={
            newCount > 0
              ? `${newCount} new messages, jump to latest`
              : "Jump to latest message"
          }
          className={cn(
            "absolute z-20 flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full shadow-lg transition-transform active:scale-95",
            accent === "indigo"
              ? "bottom-4 right-4 bg-indigo-600 text-white shadow-indigo-600/30 hover:bg-indigo-700"
              : "bottom-20 right-6 bg-primary text-primary-foreground shadow-primary/30 hover:bg-primary/90 max-md:size-11",
            newCount > 0 ? "px-4 text-xs font-semibold" : "w-10",
            className
          )}
        >
          <ArrowDown className="h-4 w-4" />
          {newCount > 0 && <span>{newCount} new</span>}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
