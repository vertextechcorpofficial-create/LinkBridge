"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  Pin,
  RefreshCw,
  Reply,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn, copyToClipboard } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Avatar from "@/modules/client/messaging/components/Avatar";
import Highlight from "@/modules/client/messaging/components/Highlight";
import SystemMessageRenderer from "./SystemMessageRenderer";
import DeleteMessageModal from "./DeleteMessageModal";
import {
  BubbleAccentVariant,
  formatBubbleDateTime,
  SHARED_ALLOWED_REACTIONS,
  SharedBubbleMessage,
  SHOW_SEEN_AVATAR,
} from "./bubble/bubble-types";
import {
  AnimatedEmoji,
  BubbleActions,
  ReactionPills,
} from "./bubble/MessageBubbleActions";
import { MessageAttachmentItem } from "./bubble/MessageAttachmentItem";

const DocumentViewer = dynamic(
  () => import("@/components/DocumentViewer").then((mod) => mod.DocumentViewer),
  { ssr: false }
);

const LONG_PRESS_MS = 450;
const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;

function DateDivider({ label }: { label: string }) {
  return (
    <div className="pointer-events-none my-4 flex select-none items-center gap-3 px-2">
      <div className="h-px flex-1 bg-border/80" />
      <span
        data-slot="message-date-divider"
        className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
      >
        {label}
      </span>
      <div className="h-px flex-1 bg-border/80" />
    </div>
  );
}

function MessageText({
  text,
  query,
  isOwn,
  accentVariant,
}: {
  text: string;
  query?: string;
  isOwn: boolean;
  accentVariant: BubbleAccentVariant;
}) {
  const parts = text.split(URL_RE);
  const linkClass = isOwn
    ? accentVariant === "indigo"
      ? "text-white hover:text-indigo-100"
      : "text-primary-foreground hover:opacity-85"
    : accentVariant === "indigo"
    ? "text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
    : "text-primary hover:opacity-80";

  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className={cn("break-all underline underline-offset-2", linkClass)}
          >
            {part}
          </a>
        ) : query ? (
          <Highlight key={i} text={part} query={query} />
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export interface SharedMessageBubbleProps {
  message: SharedBubbleMessage;
  isOwn: boolean;
  accentVariant?: BubbleAccentVariant;
  showDateDivider?: boolean;
  dateLabel?: string;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  otherParty?: { name: string; avatar?: string | null };
  searchQuery?: string;
  isActiveMatch?: boolean;
  isSending?: boolean;
  /** Shown as a Messenger-style mini avatar beneath the latest own message read by the other party */
  seenBy?: { name: string; avatar?: string | null; seenAt?: string | null } | null;
  onToggleReaction?: (messageId: number, reaction: string) => void;
  onRetry?: (messageId: number) => void;
  onReply?: (message: SharedBubbleMessage) => void;
  onTogglePin?: (messageId: number) => void;
  onDelete?: (messageId: number) => void;
  onReport?: (messageId: number) => void;
  onJumpToMessage?: (messageId: number) => void;
}

function SharedMessageBubble({
  message,
  isOwn,
  accentVariant = "primary",
  showDateDivider,
  dateLabel,
  isFirstInGroup = true,
  isLastInGroup = true,
  otherParty,
  searchQuery,
  isActiveMatch,
  isSending = false,
  seenBy = null,
  onToggleReaction,
  onRetry,
  onReply,
  onTogglePin,
  onDelete,
  onReport,
  onJumpToMessage,
}: SharedMessageBubbleProps) {
  const {
    message_type,
    message_content,
    created_at,
    attachments,
    is_edited,
    reactions,
    is_pinned,
    is_deleted,
    reply_to,
  } = message;

  const [previewDoc, setPreviewDoc] = useState<{ fileName: string; fileUrl: string } | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [isActionPickerOpen, setIsActionPickerOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [animatingReaction, setAnimatingReaction] = useState<string | null>(null);
  const [showSent, setShowSent] = useState(false);
  const [reactedTarget, setReactedTarget] = useState<string | null>(null);

  const pressRef = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(
    null
  );
  const animTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  const myReaction = reactions?.find((r) => r.reacted_by_me)?.reaction;
  const hasReactions = Boolean(reactions && reactions.length > 0);

  const shouldShowReactions = useCallback(
    (targetKey: string) => {
      if (!hasReactions) return false;
      if (reactedTarget) return reactedTarget === targetKey;
      if (attachments && attachments.length > 0) {
        return String(attachments[0].attachment_id) === targetKey;
      }
      return targetKey === "text";
    },
    [hasReactions, reactedTarget, attachments]
  );

  const cancelPress = useCallback(() => {
    if (pressRef.current) {
      clearTimeout(pressRef.current.timer);
      pressRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelPress();
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      if (sentTimerRef.current) clearTimeout(sentTimerRef.current);
    };
  }, [cancelPress]);

  // Schedule "Sent ✓" transition asynchronously via requestAnimationFrame to
  // avoid synchronous setState inside an effect.
  const prevSendingRef = useRef(isSending);
  useEffect(() => {
    let rafId: number | null = null;
    if (prevSendingRef.current && !isSending && isOwn) {
      rafId = requestAnimationFrame(() => {
        setShowSent(true);
        if (sentTimerRef.current) clearTimeout(sentTimerRef.current);
        sentTimerRef.current = setTimeout(() => setShowSent(false), 1500);
      });
    }
    prevSendingRef.current = isSending;
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [isSending, isOwn]);

  useEffect(() => {
    if (!showPicker) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rowRef.current?.contains(e.target as Node)) {
        setShowPicker(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setShowPicker(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [showPicker]);

  const handleReact = useCallback(
    (emoji: string) => {
      onToggleReaction?.(message.message_id, emoji);
      setAnimatingReaction(emoji);
      if (animTimerRef.current) clearTimeout(animTimerRef.current);
      animTimerRef.current = setTimeout(() => setAnimatingReaction(null), 350);
      setShowPicker(false);
    },
    [message.message_id, onToggleReaction]
  );

  const handleTargetedReact = useCallback(
    (targetKey: string, emoji: string) => {
      setReactedTarget(targetKey);
      handleReact(emoji);
    },
    [handleReact]
  );

  const handleCopy = useCallback(async () => {
    if (!message_content) return;
    await copyToClipboard(message_content);
    setShowPicker(false);
  }, [message_content]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    cancelPress();
    pressRef.current = {
      x: e.clientX,
      y: e.clientY,
      timer: setTimeout(() => {
        pressRef.current = null;
        setShowPicker(true);
        navigator.vibrate?.(10);
      }, LONG_PRESS_MS),
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const press = pressRef.current;
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) cancelPress();
  };

  if (message_type === "SYSTEM") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        {showDateDivider && dateLabel && <DateDivider label={dateLabel} />}
        <div className="my-3 flex justify-center px-4">
          <SystemMessageRenderer message={message} />
        </div>
      </motion.div>
    );
  }

  const radius = isOwn
    ? cn("rounded-2xl rounded-br-md", !isFirstInGroup && "rounded-tr-md")
    : cn("rounded-2xl rounded-bl-md", !isFirstInGroup && "rounded-tl-md");

  const ownBubbleBg =
    accentVariant === "indigo"
      ? "bg-indigo-600 text-white"
      : "bg-primary text-primary-foreground";
  const ownDeletedBg =
    accentVariant === "indigo"
      ? "bg-indigo-600/60 text-white/90"
      : "bg-primary/60 text-primary-foreground/90";
  const ownQuoteBg =
    accentVariant === "indigo"
      ? "bg-black/25 hover:bg-black/30 text-white/95 border-amber-300"
      : "bg-primary-foreground/15 hover:bg-primary-foreground/20 text-primary-foreground border-amber-300";
  const otherQuoteBorder =
    accentVariant === "indigo" ? "border-indigo-500 dark:border-indigo-400" : "border-primary";
  const otherQuoteSender =
    accentVariant === "indigo" ? "text-indigo-600 dark:text-indigo-400" : "text-primary";
  const ownTooltipSurface =
    accentVariant === "indigo"
      ? "bg-indigo-950 text-indigo-100 border border-indigo-700/80 dark:border-indigo-600/70"
      : "bg-card text-foreground border border-border/80";
  const ownTooltipArrow =
    accentVariant === "indigo"
      ? "right-3.5 bg-indigo-950 border-l border-t border-indigo-700/80 dark:border-indigo-600/70"
      : "right-3.5 bg-card border-l border-t border-border/80";

  const textActionsNode = (
    <BubbleActions
      isOwn={isOwn}
      accentVariant={accentVariant}
      onReply={onReply ? () => onReply(message) : undefined}
      onTogglePin={onTogglePin ? () => onTogglePin(message.message_id) : undefined}
      isPinned={is_pinned}
      onCopy={handleCopy}
      copyLabel="Copy text"
      onDelete={onDelete ? () => setShowDeleteModal(true) : undefined}
      onReport={onReport ? () => onReport(message.message_id) : undefined}
      onReact={(emoji) => handleTargetedReact("text", emoji)}
      myReaction={myReaction}
      animatingReaction={animatingReaction}
      onPickerOpenChange={setIsActionPickerOpen}
    />
  );

  return (
    <motion.div
      data-message-id={message.message_id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={cn(
        "relative w-full min-w-0",
        (showPicker || isActionPickerOpen) && "z-40",
        isFirstInGroup && !showDateDivider ? "mt-3" : "mt-0.5"
      )}
    >
      {showDateDivider && dateLabel && <DateDivider label={dateLabel} />}

      <div
        ref={rowRef}
        className={cn(
          "group relative flex w-full min-w-0 flex-col",
          hasReactions && "mb-3",
          isOwn ? "items-end" : "items-start"
        )}
      >
        <div
          className={cn(
            "relative flex w-full min-w-0 items-end gap-2",
            isOwn ? "justify-end" : "justify-start"
          )}
        >
          {!isOwn && (
            <div className="w-7 shrink-0">
              {isLastInGroup && otherParty?.name && (
                <Avatar
                  name={otherParty.name}
                  src={otherParty.avatar}
                  size={28}
                  className="ring-0"
                />
              )}
            </div>
          )}

          {/* Bubble column */}
          <div
            className={cn(
              "relative flex min-w-0 max-w-[85%] flex-col gap-1 sm:max-w-[75%]",
              isOwn ? "items-end" : "items-start"
            )}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={cancelPress}
            onPointerCancel={cancelPress}
          >
            {!isOwn && isFirstInGroup && otherParty?.name && (
              <span className="select-none px-1 text-[11px] font-medium text-muted-foreground">
                {otherParty.name}
              </span>
            )}

            {/* Mobile touch long-press reaction picker */}
            <AnimatePresence>
              {showPicker && (
                <motion.div
                  role="menu"
                  initial={{ opacity: 0, scale: 0.85, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.85, y: 10 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  className={cn(
                    "absolute -top-12 z-40 flex max-w-[calc(100vw-2rem)] items-center gap-0.5 overflow-x-auto rounded-2xl border border-border/80 bg-card/95 p-1 text-card-foreground shadow-2xl backdrop-blur-md md:hidden",
                    isOwn ? "right-0" : "-left-9"
                  )}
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
                        onClick={() => handleReact(emoji)}
                        className={cn(
                          "relative flex size-10 cursor-pointer items-center justify-center rounded-xl text-lg transition-colors duration-150",
                          isSelected
                            ? "scale-110 border border-primary/40 bg-primary/15 text-primary"
                            : "hover:scale-110 hover:bg-muted"
                        )}
                      >
                        <AnimatedEmoji
                          emoji={emoji}
                          isAnimating={animatingReaction === emoji}
                        />
                        {isSelected && (
                          <span className="absolute -bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-primary" />
                        )}
                      </button>
                    );
                  })}

                  {message_content && (
                    <>
                      <span className="mx-0.5 h-5 w-px bg-border md:hidden" />
                      <button
                        type="button"
                        role="menuitem"
                        aria-label="Copy message text"
                        onClick={handleCopy}
                        className="flex size-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted md:hidden"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Content column */}
            <div
              className={cn(
                "relative flex min-w-0 max-w-full flex-col gap-1.5",
                isOwn ? "items-end" : "items-start",
                isActiveMatch &&
                  "rounded-2xl ring-2 ring-amber-400 ring-offset-2 ring-offset-background"
              )}
            >
              {/* Hover date & delivery status tooltip */}
              {!is_deleted && (
                <div
                  className={cn(
                    "pointer-events-none absolute z-50 flex select-none items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium shadow-md transition-opacity duration-150 delay-0",
                    showPicker || isActionPickerOpen
                      ? "pointer-events-none opacity-0"
                      : "opacity-0 group-hover:opacity-100 group-hover:delay-[400ms]",
                    hasReactions ? "top-full mt-4" : "top-full mt-1.5",
                    isOwn
                      ? cn("right-0 justify-end", ownTooltipSurface)
                      : "left-0 justify-start border border-border/80 bg-card text-card-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "absolute -top-1 h-2 w-2 rotate-45",
                      isOwn
                        ? ownTooltipArrow
                        : "left-3.5 border-l border-t border-border/80 bg-card"
                    )}
                  />
                  {isOwn && message.delivery_status === "failed" ? (
                    <>
                      <AlertCircle className="relative z-10 h-3 w-3 shrink-0 text-rose-400" />
                      <span className="relative z-10 text-rose-300">Failed to send</span>
                    </>
                  ) : isOwn && (message.delivery_status === "sending" || isSending) ? (
                    <>
                      <Loader2 className="relative z-10 h-3 w-3 shrink-0 animate-spin text-primary" />
                      <span className="relative z-10">Sending…</span>
                    </>
                  ) : (
                    <>
                      {isOwn && <Check className="relative z-10 h-3 w-3 shrink-0 text-primary" />}
                      <span className="relative z-10">
                        {isOwn
                          ? `Sent ${formatBubbleDateTime(created_at)}`
                          : formatBubbleDateTime(created_at)}
                      </span>
                      {is_edited && (
                        <span className="relative z-10 italic opacity-75">(edited)</span>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Pinned badge */}
              <AnimatePresence>
                {is_pinned && !is_deleted && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.85, y: -4, height: 0 }}
                    animate={{ opacity: 1, scale: 1, y: 0, height: "auto" }}
                    exit={{ opacity: 0, scale: 0.85, y: -4, height: 0 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className="flex items-center gap-1 overflow-hidden px-1 text-[11px] font-medium text-amber-500"
                  >
                    <motion.div
                      animate={{ rotate: [0, -15, 15, 0] }}
                      transition={{ duration: 0.35, ease: "easeOut" }}
                    >
                      <Pin className="h-3 w-3 fill-amber-500" />
                    </motion.div>
                    <span>Pinned</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {is_deleted ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.92, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.25, ease: "easeOut" }}
                  className={cn(
                    "w-fit max-w-full cursor-default select-text px-3.5 py-2 text-xs italic leading-relaxed opacity-75 shadow-xs",
                    radius,
                    isOwn
                      ? ownDeletedBg
                      : "border border-border/60 bg-muted text-muted-foreground"
                  )}
                >
                  This message was removed
                </motion.div>
              ) : (
                <>
                  {(message_content || reply_to) && (
                    <div
                      className={cn(
                        "group/row flex min-w-0 max-w-full items-center gap-1.5",
                        isOwn ? "justify-end" : "justify-start",
                        shouldShowReactions("text") && "mb-2.5"
                      )}
                    >
                      {isOwn && textActionsNode}

                      <div
                        data-slot={isOwn ? "message-bubble-own" : "message-bubble-other"}
                        className={cn(
                          "relative w-fit max-w-full cursor-default select-text leading-relaxed shadow-xs max-md:select-none",
                          radius,
                          isOwn
                            ? ownBubbleBg
                            : "border border-border/60 bg-card text-card-foreground"
                        )}
                      >
                        {reply_to && !is_deleted && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onJumpToMessage?.(reply_to.message_id);
                            }}
                            className={cn(
                              "m-1.5 flex w-[calc(100%-12px)] flex-col overflow-hidden rounded-xl border-l-2 px-2.5 py-1.5 text-left transition",
                              isOwn
                                ? ownQuoteBg
                                : cn("bg-muted hover:bg-muted/80 text-foreground", otherQuoteBorder)
                            )}
                          >
                            <div className="flex items-center gap-1">
                              <Reply className="h-3 w-3 shrink-0 opacity-80" />
                              <span
                                className={cn(
                                  "truncate text-[10px] font-bold",
                                  isOwn ? "text-amber-300" : otherQuoteSender
                                )}
                              >
                                {reply_to.sender_id === message.sender_id
                                  ? "You"
                                  : reply_to.sender_name &&
                                    reply_to.sender_name !== "Freelancer" &&
                                    reply_to.sender_name !== "Client"
                                  ? reply_to.sender_name
                                  : otherParty?.name || reply_to.sender_name || "User"}
                              </span>
                            </div>
                            <span
                              className={cn(
                                "mt-0.5 line-clamp-1 truncate text-[11px] opacity-90",
                                (reply_to.is_deleted ||
                                  reply_to.message_content === "This message was removed") &&
                                  "italic opacity-70"
                              )}
                            >
                              {reply_to.is_deleted ||
                              reply_to.message_content === "This message was removed"
                                ? "This message was removed"
                                : (reply_to.message_content &&
                                  reply_to.message_content !== "Attachment"
                                    ? reply_to.message_content
                                    : reply_to.attachments?.[0]?.file_name) ||
                                  reply_to.message_content ||
                                  "Attachment"}
                            </span>
                          </button>
                        )}

                        {message_content && (
                          <div className="wrap-anywhere whitespace-pre-wrap px-3.5 py-2 text-sm">
                            <MessageText
                              text={message_content}
                              query={searchQuery}
                              isOwn={isOwn}
                              accentVariant={accentVariant}
                            />
                          </div>
                        )}

                        {shouldShowReactions("text") && reactions && (
                          <ReactionPills
                            reactions={reactions}
                            isOwn={isOwn}
                            animatingReaction={animatingReaction}
                            accentVariant={accentVariant}
                            onReact={(emoji) => handleTargetedReact("text", emoji)}
                          />
                        )}
                      </div>

                      {!isOwn && textActionsNode}
                    </div>
                  )}

                  {attachments?.map((att) => (
                    <MessageAttachmentItem
                      key={att.attachment_id}
                      message={message}
                      attachment={att}
                      isOwn={isOwn}
                      radius={radius}
                      accentVariant={accentVariant}
                      searchQuery={searchQuery}
                      showReactions={shouldShowReactions(String(att.attachment_id))}
                      reactions={reactions}
                      myReaction={myReaction}
                      animatingReaction={animatingReaction}
                      onPreview={setPreviewDoc}
                      onReply={onReply}
                      onTogglePin={onTogglePin}
                      onRequestDelete={onDelete ? () => setShowDeleteModal(true) : undefined}
                      onReport={onReport}
                      onReact={handleTargetedReact}
                      onPickerOpenChange={setIsActionPickerOpen}
                    />
                  ))}
                </>
              )}
            </div>

            {/* Own message delivery status */}
            {isOwn &&
              (message.delivery_status === "failed" ||
                message.delivery_status === "sending" ||
                isSending) ? (
              <AnimatePresence mode="wait">
                {message.delivery_status === "failed" ? (
                  <motion.div
                    key="failed"
                    initial={{ opacity: 0, y: -2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="mt-0.5 flex select-none items-center gap-1.5 pr-1 text-[11px] text-destructive"
                  >
                    <span>Failed</span>
                    {onRetry && (
                      <button
                        type="button"
                        onClick={() => onRetry(message.message_id)}
                        className="flex cursor-pointer items-center gap-1 font-medium underline underline-offset-2 transition-colors hover:opacity-80"
                      >
                        <RefreshCw className="h-2.5 w-2.5" />
                        Retry
                      </button>
                    )}
                  </motion.div>
                ) : (
                  <motion.span
                    key="sending"
                    initial={{ opacity: 0, y: -2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="mt-0.5 select-none pr-1 text-[11px] text-muted-foreground"
                  >
                    Sending…
                  </motion.span>
                )}
              </AnimatePresence>
            ) : isOwn && !(SHOW_SEEN_AVATAR && seenBy) && (message.delivery_status === "sent" || showSent) ? (
              <motion.span
                key="sent"
                initial={{ opacity: 0, y: -2 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="mt-0.5 select-none pr-1 text-[11px] text-muted-foreground"
              >
                Sent ✓
              </motion.span>
            ) : null}
          </div>
        </div>

        {/* Messenger-style "Seen" read cursor at bottom-right of the latest message seen by the other party */}
        {SHOW_SEEN_AVATAR &&
          seenBy &&
          !(
            isOwn &&
            (message.delivery_status === "failed" ||
              message.delivery_status === "sending" ||
              isSending)
          ) && (
            <motion.div
              key={`seen-${message.message_id}`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              title={
                seenBy.seenAt
                  ? `Seen by ${seenBy.name} · ${formatBubbleDateTime(seenBy.seenAt)}`
                  : `Seen by ${seenBy.name}`
              }
              aria-label={`Seen by ${seenBy.name}`}
              className="mt-0.5 flex w-full select-none items-center justify-end pr-0.5"
            >
              <Avatar
                name={seenBy.name}
                src={seenBy.avatar}
                size={16}
                className="ring-1 ring-background shadow-2xs"
              />
            </motion.div>
          )}
      </div>

      {/* Document preview */}
      <Dialog open={!!previewDoc} onOpenChange={(o) => !o && setPreviewDoc(null)}>
        <DialogContent className="flex h-[85vh] w-full flex-col gap-0 overflow-hidden p-0 max-md:max-h-[90dvh] sm:max-w-4xl">
          <DialogHeader className="flex shrink-0 flex-row items-center justify-between border-b px-6 py-3.5">
            <div className="flex min-w-0 items-center gap-2 pr-4">
              <FileText className="h-4 w-4 shrink-0 text-primary" />
              <DialogTitle className="truncate text-sm font-bold">
                {previewDoc?.fileName}
              </DialogTitle>
            </div>
            {previewDoc && (
              <a
                href={previewDoc.fileUrl}
                download={previewDoc.fileName}
                className="mr-8 inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:opacity-90 max-md:min-h-10"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </a>
            )}
          </DialogHeader>
          <div className="relative flex-1 overflow-hidden bg-muted">
            {previewDoc && (
              <DocumentViewer
                fileUrl={previewDoc.fileUrl}
                fileName={previewDoc.fileName}
                hideDownloadButton
                hideFileName
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      <DeleteMessageModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={() => {
          setShowDeleteModal(false);
          onDelete?.(message.message_id);
        }}
      />
    </motion.div>
  );
}

export default React.memo(SharedMessageBubble);
