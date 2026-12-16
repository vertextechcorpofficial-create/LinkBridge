"use client";

import React from "react";
import Link from "next/link";
import { MessageSquareDashed } from "lucide-react";
import { SeasonalEmptyChatBadge } from "@/components/seasonal/SeasonalElementAccents";
import { useThemeSettings } from "@/components/theme/useThemeSettings";
import { cn } from "@/lib/utils";
import type { BubbleAccentVariant } from "./bubble/bubble-types";

export interface SharedEmptyStateProps {
  message?: string;
  subMessage?: string;
  accentVariant?: BubbleAccentVariant;
  action?: {
    label: string;
    href: string;
  };
}

export default function SharedEmptyState({
  message = "Select a conversation",
  subMessage = "Choose a conversation from the left to start chatting",
  accentVariant = "primary",
  action,
}: SharedEmptyStateProps) {
  const isIndigo = accentVariant === "indigo";
  const { activeSeasonMotif, activeMotifConfig, showSeasonalDecor } = useThemeSettings();

  return (
    <div className="flex h-full max-h-full flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
      <div className="relative">
        <div
          className={cn(
            "absolute inset-0 rounded-full blur-2xl",
            isIndigo ? "bg-indigo-500/20" : "bg-primary/15"
          )}
        />
        <div
          className={cn(
            "relative rounded-3xl border p-6",
            isIndigo
              ? "border-indigo-100 bg-gradient-to-br from-indigo-50 to-violet-50 dark:border-indigo-900/50 dark:from-indigo-950/30 dark:to-violet-950/30"
              : "border-primary/20 bg-primary/10"
          )}
        >
          {showSeasonalDecor && (activeMotifConfig || activeSeasonMotif) && (
            <SeasonalEmptyChatBadge config={activeMotifConfig} palette={activeSeasonMotif} />
          )}
          <MessageSquareDashed
            className={cn(
              "h-12 w-12",
              isIndigo ? "text-indigo-400 dark:text-indigo-500" : "text-primary"
            )}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <h3 className="text-base font-semibold text-foreground">{message}</h3>
        <p className="max-w-sm text-sm text-muted-foreground">{subMessage}</p>
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex items-center justify-center rounded-full bg-gradient-to-r from-primary via-[var(--season-via)] to-[var(--season-to)] px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-all hover:brightness-110 active:scale-[0.98]"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
