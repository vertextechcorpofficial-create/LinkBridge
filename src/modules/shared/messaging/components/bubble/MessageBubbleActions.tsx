"use client";

import React, { useState, useRef, useEffect } from "react";
import { Check, Copy, Flag, MoreHorizontal, Pin, Reply, Smile, Trash2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  BubbleAccentVariant,
  SHARED_ALLOWED_REACTIONS,
  SharedBubbleReactionGroup,
} from "./bubble-types";

export function AnimatedEmoji({
  emoji,
  isAnimating,
}: {
  emoji: string;
  isAnimating: boolean;
}) {
  return (
    <motion.span
      animate={
        isAnimating
          ? { scale: [1, 1.45, 0.88, 1], rotate: [0, -14, 10, 0] }
          : { scale: 1, rotate: 0 }
      }
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="inline-block select-none leading-none"
    >
      {emoji}
    </motion.span>
  );
}

export function ReactionPills({
  reactions,
  isOwn,
  animatingReaction,
  accentVariant,
  onReact,
}: {
  reactions: SharedBubbleReactionGroup[];
  isOwn: boolean;
  animatingReaction: string | null;
  accentVariant: BubbleAccentVariant;
  onReact: (emoji: string) => void;
}) {
  const activeStyle =
    accentVariant === "indigo"
      ? "border-indigo-300 bg-indigo-50 text-indigo-600 dark:border-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400"
      : "border-primary/30 bg-primary/15 text-primary";

  return (
    <AnimatePresence>
      <motion.div
        initial={{ scale: 0.6, opacity: 0, y: 4 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.6, opacity: 0, y: 4 }}
        transition={{ type: "spring", stiffness: 500, damping: 28 }}
        className={cn(
          "absolute -bottom-2.5 z-20 flex items-center gap-0.5 rounded-full shadow-xs backdrop-blur-xs",
          isOwn ? "right-2" : "left-2"
        )}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {reactions.map((r) => {
          const tooltipText =
            r.users && r.users.length > 0
              ? r.users.map((u) => u.user_name).join(", ")
              : `${r.count} reaction${r.count > 1 ? "s" : ""}`;

          return (
            <motion.button
              layout
              key={r.reaction}
              type="button"
              onClick={() => onReact(r.reaction)}
              title={tooltipText}
              aria-label={`${r.reaction} ${r.count}${r.reacted_by_me ? ", you reacted" : ""}. Toggle reaction`}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-xs transition-colors duration-150 active:scale-95 max-md:min-h-8",
                r.reacted_by_me
                  ? activeStyle
                  : "border-border/70 bg-card text-muted-foreground hover:border-border hover:bg-muted"
              )}
            >
              <AnimatedEmoji emoji={r.reaction} isAnimating={animatingReaction === r.reaction} />
              <span className="font-medium leading-none">{r.count}</span>
            </motion.button>
          );
        })}
      </motion.div>
    </AnimatePresence>
  );
}

export interface BubbleActionsProps {
  isOwn: boolean;
  accentVariant: BubbleAccentVariant;
  onReply?: () => void;
  onTogglePin?: () => void;
  isPinned?: boolean;
  onCopy: () => void;
  copyLabel: string;
  onDelete?: () => void;
  onReport?: () => void;
  onReact: (emoji: string) => void;
  myReaction?: string;
  animatingReaction?: string | null;
  onPickerOpenChange?: (open: boolean) => void;
}

export function BubbleActions({
  isOwn,
  accentVariant,
  onReply,
  onTogglePin,
  isPinned,
  onCopy,
  copyLabel,
  onDelete,
  onReport,
  onReact,
  myReaction,
  animatingReaction,
  onPickerOpenChange,
}: BubbleActionsProps) {
  const [showPicker, setShowPicker] = useState(false);
  const [pickerShift, setPickerShift] = useState(0);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!showPicker && !showMoreMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) {
        setShowPicker(false);
        onPickerOpenChange?.(false);
        setPickerShift(0);
        setShowMoreMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setShowPicker(false);
        onPickerOpenChange?.(false);
        setPickerShift(0);
        setShowMoreMenu(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [showPicker, showMoreMenu, onPickerOpenChange]);

  const handleCopyClick = () => {
    onCopy();
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    setShowMoreMenu(false);
  };

  const handleTogglePicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowMoreMenu(false);
    const next = !showPicker;
    if (next && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const triggerCenter = rect.left + rect.width / 2;
      const pickerWidth = 300;
      const halfWidth = pickerWidth / 2;
      const container =
        triggerRef.current.closest<HTMLElement>(".overflow-y-auto") ?? document.body;
      const containerRect = container.getBoundingClientRect();
      const minLeft = Math.max(12, containerRect.left + 12);
      const maxRight = Math.min(window.innerWidth - 12, containerRect.right - 12);

      let shift = 0;
      if (triggerCenter - halfWidth < minLeft) {
        shift = minLeft - (triggerCenter - halfWidth);
      } else if (triggerCenter + halfWidth > maxRight) {
        shift = maxRight - (triggerCenter + halfWidth);
      }
      setPickerShift(shift);
    } else {
      setPickerShift(0);
    }
    setShowPicker(next);
    onPickerOpenChange?.(next);
  };

  const focusRing =
    accentVariant === "indigo"
      ? "focus-visible:ring-indigo-500"
      : "focus-visible:ring-primary";
  const selectedEmojiCls =
    accentVariant === "indigo"
      ? "scale-110 border border-indigo-400/80 bg-indigo-100/90 dark:border-indigo-600/80 dark:bg-indigo-950/90"
      : "scale-110 border border-primary/40 bg-primary/15 text-primary";
  const selectedDotCls = accentVariant === "indigo" ? "bg-indigo-500" : "bg-primary";

  const actionButton = cn(
    "flex h-7 w-7 items-center justify-center rounded-full border border-border/70 bg-card text-muted-foreground shadow-sm transition hover:scale-110 hover:text-foreground active:scale-95 focus-visible:outline-none focus-visible:ring-2",
    focusRing
  );

  return (
    <div
      ref={menuRef}
      className={cn(
        "shrink-0 items-center gap-1 self-center transition-opacity duration-150",
        showPicker ? "z-50 opacity-100!" : "z-10",
        "hidden md:flex md:opacity-0 group-hover/row:opacity-100 focus-within:opacity-100",
        (showPicker || showMoreMenu) && "opacity-100!"
      )}
    >
      {/* 1. Emoji Reaction Trigger */}
      <div className="relative inline-flex items-center">
        <button
          ref={triggerRef}
          type="button"
          title="Add reaction"
          aria-label="Add reaction"
          aria-expanded={showPicker}
          onClick={handleTogglePicker}
          className={cn(
            actionButton,
            showPicker && "bg-muted text-foreground ring-2 ring-primary/30"
          )}
        >
          <Smile className="h-3.5 w-3.5" />
        </button>

        <AnimatePresence>
          {showPicker && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, scale: 0.85, y: 6, x: `calc(-50% + ${pickerShift}px)` }}
              animate={{ opacity: 1, scale: 1, y: 0, x: `calc(-50% + ${pickerShift}px)` }}
              exit={{ opacity: 0, scale: 0.85, y: 6, x: `calc(-50% + ${pickerShift}px)` }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="absolute bottom-full left-1/2 mb-2 z-50 flex min-w-max items-center gap-1 rounded-2xl border border-border/80 bg-card/95 p-1.5 shadow-2xl backdrop-blur-md"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {SHARED_ALLOWED_REACTIONS.map((emoji) => {
                const isSelected = emoji === myReaction;
                return (
                  <button
                    key={emoji}
                    type="button"
                    role="menuitemcheckbox"
                    aria-label={`React with ${emoji}`}
                    aria-checked={isSelected}
                    onClick={() => {
                      onReact(emoji);
                      setShowPicker(false);
                      onPickerOpenChange?.(false);
                    }}
                    className={cn(
                      "relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl text-lg transition-colors duration-150",
                      isSelected ? selectedEmojiCls : "hover:scale-110 hover:bg-muted"
                    )}
                  >
                    <AnimatedEmoji emoji={emoji} isAnimating={animatingReaction === emoji} />
                    {isSelected && (
                      <span
                        className={cn(
                          "absolute -bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full",
                          selectedDotCls
                        )}
                      />
                    )}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2. Reply */}
      {onReply && (
        <button
          type="button"
          title="Reply"
          aria-label="Reply to message"
          onClick={onReply}
          className={actionButton}
        >
          <Reply className="h-3.5 w-3.5" />
        </button>
      )}

      {/* 3. More Actions Menu */}
      <div className="relative inline-flex items-center">
        <button
          type="button"
          title="More actions"
          aria-label="More actions"
          aria-expanded={showMoreMenu}
          onClick={(e) => {
            e.stopPropagation();
            setShowPicker(false);
            setShowMoreMenu((prev) => !prev);
          }}
          className={cn(actionButton, showMoreMenu && "bg-muted text-foreground")}
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>

        <AnimatePresence>
          {showMoreMenu && (
            <motion.div
              role="menu"
              initial={{ opacity: 0, scale: 0.95, y: 4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 4 }}
              transition={{ duration: 0.12 }}
              className={cn(
                "absolute bottom-full mb-2 z-50 flex min-w-max flex-col rounded-2xl border border-border/80 bg-card/95 p-1.5 text-card-foreground shadow-xl backdrop-blur-xl",
                isOwn ? "right-0" : "left-0"
              )}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {onTogglePin && (
                <button
                  type="button"
                  onClick={() => {
                    onTogglePin();
                    setShowMoreMenu(false);
                  }}
                  className="flex w-full items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  <Pin
                    className={cn(
                      "h-3.5 w-3.5",
                      isPinned ? "fill-amber-500 text-amber-500" : "text-muted-foreground"
                    )}
                  />
                  <span>{isPinned ? "Unpin message" : "Pin message"}</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleCopyClick}
                className="flex w-full items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-foreground transition hover:bg-muted"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span>{copied ? "Copied" : copyLabel}</span>
              </button>

              {isOwn && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onDelete();
                  }}
                  className="flex w-full items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove message</span>
                </button>
              )}

              {!isOwn && onReport && (
                <button
                  type="button"
                  onClick={() => {
                    setShowMoreMenu(false);
                    onReport();
                  }}
                  className="flex w-full items-center gap-2 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/10"
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>Report message</span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
