"use client";

// src/modules/client/messaging/components/ChatPanel.tsx
//
// NOTE: render this with key={conversation.conversation_id} (MessagingModule does)
// so scroll, search and unread-marker state reset cleanly per conversation.

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Briefcase,
  ArrowLeft,
  ChevronUp,
  ChevronDown,
  Search,
  X,
  PanelRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { Conversation, Message } from "../types";
import MessageBubble from "./MessageBubble";
import MessageInput from "./MessageInput";
import Avatar from "./Avatar";
import { cn } from "@/lib/utils";
import { formatSeparatorLabel, isSameDay, minutesBetween } from "../utils";
import ConversationDetailsSidebar from "@/modules/shared/messaging/components/ConversationDetailsSidebar";
import ReportMessageModal from "@/modules/shared/messaging/components/ReportMessageModal";
import PinnedMessagesModal from "@/modules/shared/messaging/components/PinnedMessagesModal";
import { PinnedMessagesBanner } from "@/modules/shared/messaging/components/chat/PinnedMessagesBanner";
import { LoadOlderMessagesButton } from "@/modules/shared/messaging/components/chat/LoadOlderMessagesButton";
import { ScrollToBottomButton } from "@/modules/shared/messaging/components/chat/ScrollToBottomButton";
import {
  filterLatestInterviewCards,
  MessagesSkeleton,
  UnreadDivider,
} from "@/modules/shared/messaging/components/chat/chat-helpers";
import { useThemeSettings } from "@/components/theme/useThemeSettings";
import { SeasonalChatWallpaper } from "@/components/seasonal/SeasonalElementAccents";

interface Props {
  jump?: { id: number; query: string } | null;
  conversation: Conversation;
  messages: Message[];
  currentUserId: number;
  loading: boolean;
  loadingOlder?: boolean;
  hasMore?: boolean;
  uploading: boolean;
  error: string;
  /** How many unread messages this conversation had when it was opened */
  unreadAtOpen?: number;
  isArchived?: boolean;
  onSend: (content: string, files: File[], replyToMessageId?: number) => Promise<boolean>;
  onRefresh: () => void;
  onLoadOlder?: () => Promise<"loaded" | "exhausted" | "failed">;
  onArchive?: () => void;
  onBack?: () => void; // mobile
  onToggleReaction?: (messageId: number, reaction: string) => void;
  onRetry?: (messageId: number) => void;
  onDeleteMessage?: (messageId: number) => Promise<boolean>;
  onTogglePin?: (messageId: number) => Promise<boolean>;
}

const GROUP_WINDOW_MIN = 30;

function sameGroup(a?: Message, b?: Message): boolean {
  return (
    !!a &&
    !!b &&
    a.message_type !== "SYSTEM" &&
    b.message_type !== "SYSTEM" &&
    a.sender_id === b.sender_id &&
    isSameDay(a.created_at, b.created_at) &&
    minutesBetween(a.created_at, b.created_at) < GROUP_WINDOW_MIN
  );
}

export default function ChatPanel({
  jump,
  conversation,
  messages,
  currentUserId,
  loading,
  loadingOlder,
  hasMore,
  uploading,
  error,
  unreadAtOpen = 0,
  isArchived = false,
  onSend,
  onRefresh,
  onLoadOlder,
  onArchive,
  onBack,
  onToggleReaction,
  onRetry,
  onDeleteMessage,
  onTogglePin,
}: Props) {
  const {
    other_party_avatar,
    other_party_email,
    job_title,
    conversation_type,
    conversation_id,
  } = conversation;
  const otherName = conversation.other_party_name || "Freelancer";
  const firstName = otherName.split(" ")[0];
  const { activeSeasonMotif, activeMotifConfig, showSeasonalDecor } = useThemeSettings();

  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true); // true while the user is at (or near) the bottom
  const anchorRef = useRef<{ height: number; top: number } | null>(null);
  const prevLastIdRef = useRef<number | null>(null);
  const markerComputedRef = useRef(false);

  const [showJump, setShowJump] = useState(false);
  const [newBelow, setNewBelow] = useState(0);
  const [unreadMarkerId, setUnreadMarkerId] = useState<number | null>(null);

  // sidebar & action state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showPinnedModal, setShowPinnedModal] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [reportingMessageId, setReportingMessageId] = useState<number | null>(null);
  const [showReportModal, setShowReportModal] = useState(false);

  // in-chat search
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [matchIndex, setMatchIndex] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const displayMessages = useMemo(() => {
    return filterLatestInterviewCards(messages).filter((m) => !m.is_deleted);
  }, [messages]);

  let lastSeenByOther: { messageId: number; seenAt: string | null } | null = null;
  for (let i = displayMessages.length - 1; i >= 0; i--) {
    const m = displayMessages[i];
    if (m.message_type === "SYSTEM") continue;
    if (m.sender_id !== currentUserId) {
      lastSeenByOther = { messageId: m.message_id, seenAt: m.created_at ?? null };
      break;
    }
    if (m.read_by_other_at) {
      lastSeenByOther = { messageId: m.message_id, seenAt: m.read_by_other_at };
      break;
    }
  }

  const [activePinIndex, setActivePinIndex] = useState(0);

  const pinnedMessages = useMemo(() => {
    return messages.filter((m) => Boolean(m.is_pinned) && !m.is_deleted);
  }, [messages]);

  const handleReply = useCallback((m: Message) => {
    setReplyingTo(m);
  }, []);

  const handleCancelReply = useCallback(() => {
    setReplyingTo(null);
  }, []);

  const handleJumpToMessage = useCallback(
    async (messageId: number) => {
      if (messages.some((m) => m.message_id === messageId && m.is_deleted)) {
        toast.info("This message was removed.", { id: "jump-older", duration: 3000 });
        return;
      }

      let el = document.querySelector(`[data-message-id="${messageId}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }

      if (onLoadOlder) {
        const toastId = toast.loading("Loading message history…");
        for (let i = 0; i < 5; i++) {
          const outcome = await onLoadOlder();
          await new Promise((r) => setTimeout(r, 250));
          el = document.querySelector(`[data-message-id="${messageId}"]`);
          if (el) {
            toast.dismiss(toastId);
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
          }
          if (outcome === "failed") {
            // Without this the loop burned all five attempts on a failing
            // endpoint and then declared the message missing.
            toast.dismiss(toastId);
            toast.error("Older messages could not be loaded. Please try again.", {
              id: "jump-older",
              duration: 4000,
            });
            return;
          }
          if (outcome === "exhausted") break;
        }
        toast.dismiss(toastId);
      }

      toast.info("Message could not be found in the history loaded so far.", {
        id: "jump-older",
        duration: 3000,
      });
    },
    [onLoadOlder, messages]
  );

  const pinningRef = useRef<Set<number>>(new Set());

  const handleTogglePin = useCallback(
    async (messageId: number) => {
      // The route reads the current pin before writing it, so two overlapping
      // toggles both see "not pinned" and insert two vs_message_pin rows for one
      // message — and the menu item is still clickable while it animates out.
      if (pinningRef.current.has(messageId)) return;
      pinningRef.current.add(messageId);
      try {
        if (onTogglePin) {
          await onTogglePin(messageId);
        } else {
          const res = await fetch(`/api/shared/messaging/messages/${messageId}/pin`, {
            method: "POST",
          });
          if (!res.ok) throw new Error("Failed to update pin status");
          const data = await res.json();
          toast.success(data.is_pinned ? "Message pinned." : "Message unpinned.", {
            id: "pin-toggle",
            duration: 2500,
          });
          onRefresh();
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : "Failed to pin/unpin message.");
      } finally {
        pinningRef.current.delete(messageId);
      }
    },
    [onTogglePin, onRefresh]
  );

  const handleDelete = useCallback(
    async (messageId: number) => {
      if (onDeleteMessage) {
        await onDeleteMessage(messageId);
        return;
      }
      try {
        const res = await fetch(`/api/shared/messaging/messages/${messageId}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Failed to remove message");
        toast.success("Message removed.", { id: "delete-msg", duration: 2500 });
        onRefresh();
      } catch {
        toast.error("Failed to remove message.");
      }
    },
    [onDeleteMessage, onRefresh]
  );

  const handleOpenReport = useCallback((messageId?: number | null) => {
    setReportingMessageId(messageId ?? null);
    setShowReportModal(true);
  }, []);

  const handleSendWrapped = useCallback(
    async (content: string, files: File[]) => {
      const res = await onSend(content, files, replyingTo?.message_id);
      if (res) setReplyingTo(null);
      return res;
    },
    [onSend, replyingTo]
  );

  // ─── Scrolling ────────────────────────────────────────────────────────────

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }, []);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distance < 120;
    stickRef.current = nearBottom;
    setShowJump(distance > 200);
    if (nearBottom) setNewBelow(0);
  }, []);

  // Keep pinned to the bottom while content grows (images loading, new messages, etc.)
  useEffect(() => {
    const content = contentRef.current;
    if (!content || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (stickRef.current) scrollToBottom(false);
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [scrollToBottom]);

  // Initial load + new message handling
  useEffect(() => {
    if (loading) return;
    const last = messages[messages.length - 1];
    const prevLastId = prevLastIdRef.current;
    prevLastIdRef.current = last?.message_id ?? null;
    if (!last) return;

    if (prevLastId === null) {
      stickRef.current = true;
      scrollToBottom(false);
      return;
    }
    if (last.message_id === prevLastId) return;

    if (last.sender_id === currentUserId || stickRef.current) {
      stickRef.current = true;
      scrollToBottom(true);
    } else {
      setNewBelow((n) => n + 1);
    }
  }, [messages, loading, currentUserId, scrollToBottom]);

  // Load older: remember scroll position, then restore it so the view doesn't jump
  const jumped = useRef<Props["jump"]>(null);
  useEffect(() => {
    if (!jump || jumped.current === jump || loading || loadingOlder || error) return;
    const target = scrollRef.current?.querySelector(`[data-message-id="${jump.id}"]`);
    if (target) {
      stickRef.current = false;
      const frame = requestAnimationFrame(() => {
        target.scrollIntoView({ block: "center" });
        jumped.current = jump;
      });
      return () => cancelAnimationFrame(frame);
    }
    if (hasMore && onLoadOlder && !messages.some((m) => m.message_id === jump.id)) {
      void onLoadOlder();
      return;
    }
    jumped.current = jump;
    toast.info("This message is no longer available.");
  }, [jump, loading, loadingOlder, hasMore, error, messages, onLoadOlder]);

  const handleLoadOlder = () => {
    const el = scrollRef.current;
    if (el) anchorRef.current = { height: el.scrollHeight, top: el.scrollTop };
    stickRef.current = false;
    void onLoadOlder?.();
  };

  useLayoutEffect(() => {
    const el = scrollRef.current;
    const anchor = anchorRef.current;
    if (!el || !anchor || loadingOlder) return;
    el.scrollTop = anchor.top + (el.scrollHeight - anchor.height);
    anchorRef.current = null;
  }, [messages, loadingOlder]);

  // ─── "N new messages" marker (computed once, so it doesn't drift) ─────────

  useEffect(() => {
    if (loading || markerComputedRef.current || displayMessages.length === 0) return;
    markerComputedRef.current = true;
    if (unreadAtOpen <= 0) return;

    let remaining = unreadAtOpen;
    for (let i = displayMessages.length - 1; i >= 0; i--) {
      const m = displayMessages[i];
      if (m.message_type === "SYSTEM" || m.sender_id === currentUserId) continue;
      remaining -= 1;
      if (remaining === 0) {
        const targetId = m.message_id;
        queueMicrotask(() => {
          setUnreadMarkerId(targetId);
        });
        return;
      }
    }
  }, [loading, displayMessages, unreadAtOpen, currentUserId]);

  // ─── In-chat search ───────────────────────────────────────────────────────

  const trimmedQuery = query.trim().toLowerCase();
  const matchIds = useMemo(
    () =>
      trimmedQuery
        ? displayMessages
            .filter(
              (m) =>
                m.message_content?.toLowerCase().includes(trimmedQuery) ||
                m.attachments?.some((a) =>
                  a.file_name?.toLowerCase().includes(trimmedQuery)
                )
            )
            .map((m) => m.message_id)
        : [],
    [displayMessages, trimmedQuery]
  );
  const activeIdx = matchIds.length > 0 ? Math.min(matchIndex, matchIds.length - 1) : -1;
  const activeMatchId = activeIdx >= 0 ? matchIds[activeIdx] : null;

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  useEffect(() => {
    if (activeMatchId === null) return;
    stickRef.current = false;
    scrollRef.current
      ?.querySelector(`[data-message-id="${activeMatchId}"]`)
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeMatchId]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
  };

  const stepMatch = (dir: 1 | -1) => {
    if (matchIds.length === 0) return;
    setMatchIndex((activeIdx + dir + matchIds.length) % matchIds.length);
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  const iconButton =
    "flex items-center justify-center rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary max-md:size-10 max-md:p-0 dark:hover:bg-zinc-800 dark:hover:text-zinc-300";

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="relative flex h-full min-h-0 w-full min-w-0 flex-row overflow-hidden"
    >
      <div className="relative flex h-full min-h-0 flex-1 min-w-0 flex-col overflow-hidden">
        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to conversations"
              className={cn(iconButton, "text-zinc-500")}
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}

          <Avatar name={otherName} src={other_party_avatar} size={36} />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                {otherName}
              </h2>
            </div>
            {(job_title || other_party_email) && (
              <div className="mt-0.5 flex items-center gap-1">
                {job_title ? (
                  <>
                    <Briefcase className="h-3 w-3 shrink-0 text-primary/80" />
                    <span className="truncate text-xs font-medium text-primary">
                      {job_title}
                    </span>
                  </>
                ) : (
                  <span className="truncate text-xs text-zinc-500">{other_party_email}</span>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
            title="Search in conversation"
            aria-label="Search in conversation"
            aria-pressed={searchOpen}
            className={cn(
              iconButton,
              searchOpen && "bg-primary/10 text-primary"
            )}
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            title="Conversation details"
            aria-label="Conversation details"
            aria-pressed={sidebarOpen}
            className={cn(
              iconButton,
              sidebarOpen && "bg-primary/10 text-primary"
            )}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>

        {/* Sticky Pinned Messages Banner */}
        <PinnedMessagesBanner
          pinnedMessages={pinnedMessages}
          activeIndex={activePinIndex}
          onPrev={() =>
            setActivePinIndex(
              (prev) => (prev - 1 + pinnedMessages.length) % pinnedMessages.length
            )
          }
          onNext={() =>
            setActivePinIndex((prev) => (prev + 1) % pinnedMessages.length)
          }
          onJumpToMessage={handleJumpToMessage}
          onViewAll={() => setShowPinnedModal(true)}
        />

      {/* In-conversation search bar */}
      {searchOpen && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-zinc-200 bg-white px-4 py-2 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex min-w-[160px] flex-1 items-center gap-2 max-md:basis-full">
            <Search className="h-4 w-4 shrink-0 text-zinc-400" />
            <input
              ref={searchInputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setMatchIndex(Number.MAX_SAFE_INTEGER); // clamps to the newest match
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  closeSearch();
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  stepMatch(e.shiftKey ? -1 : 1);
                }
              }}
              placeholder="Search in this conversation"
              aria-label="Search in this conversation"
              className="min-w-0 flex-1 bg-transparent text-sm text-zinc-800 outline-none placeholder:text-zinc-400 max-md:text-base dark:text-zinc-100"
            />
          </div>
          <div className="flex shrink-0 items-center gap-1 max-md:w-full max-md:justify-between">
            <span className="shrink-0 text-xs tabular-nums text-zinc-500" aria-live="polite">
              {trimmedQuery
                ? matchIds.length > 0
                  ? `${activeIdx + 1} of ${matchIds.length}`
                  : "No matches"
                : hasMore
                ? "Loaded messages only"
                : ""}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => stepMatch(-1)}
                disabled={matchIds.length === 0}
                aria-label="Previous match"
                className={cn(iconButton, "disabled:opacity-30")}
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => stepMatch(1)}
                disabled={matchIds.length === 0}
                aria-label="Next match"
                className={cn(iconButton, "disabled:opacity-30")}
              >
                <ChevronDown className="h-4 w-4" />
              </button>
              <button type="button" onClick={closeSearch} aria-label="Close search" className={iconButton}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="relative min-h-0 flex-1 w-full min-w-0 overflow-hidden bg-zinc-50/50 dark:bg-zinc-950/20">
        {showSeasonalDecor && (activeMotifConfig || activeSeasonMotif) && (
          <SeasonalChatWallpaper config={activeMotifConfig} palette={activeSeasonMotif} />
        )}
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          role="log"
          aria-live="polite"
          aria-label={`Conversation with ${otherName}`}
          aria-busy={loading}
          className="relative z-10 h-full w-full min-w-0 overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-4 pb-2"
        >
          <div ref={contentRef} className="flex min-h-full w-full min-w-0 flex-col justify-end">
            {loading ? (
              <MessagesSkeleton />
            ) : displayMessages.length === 0 && !hasMore ? (
              error ? (
                // An unread thread must not render as an empty one: the "start
                // the conversation" copy below invites a first message into a
                // conversation whose history we simply could not read.
                <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
                  <p className="mx-auto max-w-xs text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    This conversation could not be loaded.
                  </p>
                  <button
                    type="button"
                    onClick={onRefresh}
                    className="rounded-lg px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
                  >
                    Try again
                  </button>
                </div>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
                  <div className="rounded-2xl bg-zinc-100 p-4 dark:bg-zinc-800">
                    <span className="text-2xl" aria-hidden="true">
                      💬
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      Start the conversation with {firstName}
                    </p>
                    <p className="mx-auto mt-1 max-w-xs text-xs text-zinc-500">
                      {job_title
                        ? `Ask about availability, rates, or past work for ${job_title}.`
                        : "Send a message below."}
                    </p>
                  </div>
                </div>
              )
            ) : (
              <>
                {hasMore && (
                  <LoadOlderMessagesButton
                    loadingOlder={loadingOlder}
                    onLoadOlder={handleLoadOlder}
                    accent="primary"
                  />
                )}

                <AnimatePresence initial={false}>
                  {displayMessages.map((msg, index) => {
                    const prev = displayMessages[index - 1];
                    const next = displayMessages[index + 1];
                    const showDateDivider =
                      !prev ||
                      !isSameDay(prev.created_at, msg.created_at) ||
                      minutesBetween(prev.created_at, msg.created_at) >= 30;
                    const startsUnread = msg.message_id === unreadMarkerId;

                    return (
                      <motion.div
                        key={msg.client_key ?? msg.message_id}
                        layout="position"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, transition: { duration: 0.12 } }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                      >
                        {startsUnread && <UnreadDivider count={unreadAtOpen} />}
                        <MessageBubble
                          message={msg}
                          isOwn={msg.sender_id === currentUserId}
                          showDateDivider={showDateDivider}
                          dateLabel={showDateDivider ? formatSeparatorLabel(msg.created_at) : undefined}
                          isFirstInGroup={startsUnread || !sameGroup(prev, msg)}
                          isLastInGroup={!sameGroup(msg, next) || next?.message_id === unreadMarkerId}
                          otherParty={{ name: otherName, avatar: other_party_avatar }}
                          searchQuery={searchOpen ? query : jump?.id === msg.message_id ? jump.query : ""}
                          isActiveMatch={msg.message_id === (searchOpen ? activeMatchId : jump?.id)}
                          seenBy={
                            lastSeenByOther && msg.message_id === lastSeenByOther.messageId
                              ? {
                                  name: otherName,
                                  avatar: other_party_avatar,
                                  seenAt: lastSeenByOther.seenAt,
                                }
                              : null
                          }
                          onToggleReaction={onToggleReaction}
                          onRetry={onRetry}
                          onReply={handleReply}
                          onTogglePin={handleTogglePin}
                          onDelete={handleDelete}
                          onReport={handleOpenReport}
                          onJumpToMessage={handleJumpToMessage}
                        />
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </>
            )}
          </div>
        </div>

        {/* Jump to latest (shows a count when new messages arrived while scrolled up) */}
        <ScrollToBottomButton
          visible={showJump}
          newCount={newBelow}
          accent="primary"
          className="bottom-4 right-4"
          onClick={() => {
            stickRef.current = true;
            setNewBelow(0);
            scrollToBottom(true);
          }}
        />
      </div>

      {/* Input: per-conversation drafts via draftKey */}
      <MessageInput
        recipient={otherName}
        job={job_title}
        disabled={loading}
        uploading={uploading}
        draftKey={conversation_id}
        replyingTo={replyingTo}
        onCancelReply={handleCancelReply}
        onSend={handleSendWrapped}
      />
      </div>

      {/* Conversation Details Sidebar */}
      <ConversationDetailsSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        otherPartyName={otherName}
        otherPartyAvatar={other_party_avatar}
        userRole="client"
        conversationType={conversation_type}
        conversationId={conversation_id}
        isArchived={isArchived}
        messages={messages}
        currentUserId={currentUserId}
        onJumpToMessage={handleJumpToMessage}
        onTogglePin={handleTogglePin}
        onRefresh={onRefresh}
        onArchive={onArchive}
        onOpenReport={handleOpenReport}
      />

      {/* Pinned Messages Modal */}
      <PinnedMessagesModal
        isOpen={showPinnedModal}
        onClose={() => setShowPinnedModal(false)}
        pinnedMessages={pinnedMessages}
        currentUserId={currentUserId}
        otherPartyName={otherName}
        onJumpToMessage={handleJumpToMessage}
        onTogglePin={handleTogglePin}
      />

      {/* Report Modal */}
      <ReportMessageModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        messageId={reportingMessageId}
        conversationId={conversation_id}
        reportedUserId={conversation.freelancer_id}
        reportedUserName={otherName}
      />
    </motion.div>
  );
}
