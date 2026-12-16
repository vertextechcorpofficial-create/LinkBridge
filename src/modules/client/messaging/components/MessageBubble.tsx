"use client";

// src/modules/client/messaging/components/MessageBubble.tsx

import React from "react";
import SharedMessageBubble from "@/modules/shared/messaging/components/SharedMessageBubble";
import type { Message } from "../types";

interface Props {
  message: Message;
  isOwn: boolean;
  showDateDivider?: boolean;
  dateLabel?: string;
  /** Consecutive messages from the same sender within 5 min are grouped */
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  otherParty?: { name: string; avatar?: string | null };
  searchQuery?: string;
  isActiveMatch?: boolean;
  /** True while the message API call is in-flight (last own message only) */
  isSending?: boolean;
  seenBy?: { name: string; avatar?: string | null; seenAt?: string | null } | null;
  onToggleReaction?: (messageId: number, reaction: string) => void;
  onRetry?: (messageId: number) => void;
  onReply?: (message: Message) => void;
  onTogglePin?: (messageId: number) => void;
  onDelete?: (messageId: number) => void;
  onReport?: (messageId: number) => void;
  onJumpToMessage?: (messageId: number) => void;
}

function MessageBubble(props: Props) {
  return <SharedMessageBubble {...props} accentVariant="primary" />;
}

export default React.memo(MessageBubble);
