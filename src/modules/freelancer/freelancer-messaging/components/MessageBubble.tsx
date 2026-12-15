"use client";

// src/modules/freelancer/freelancer-messaging/components/MessageBubble.tsx

import React from "react";
import SharedMessageBubble from "@/modules/shared/messaging/components/SharedMessageBubble";
import type { Message } from "../types";

interface Props {
  message: Message;
  isOwn: boolean;
  showDateDivider?: boolean;
  dateLabel?: string;
  onToggleReaction?: (messageId: number, reaction: string) => void;
  otherPartyName?: string;
  otherPartyAvatar?: string | null;
  searchQuery?: string;
  isActiveMatch?: boolean;
  seenBy?: { name: string; avatar?: string | null; seenAt?: string | null } | null;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  onRetry?: (messageId: number) => void;
  onReply?: (message: Message) => void;
  onTogglePin?: (messageId: number) => void;
  onDelete?: (messageId: number) => void;
  onReport?: (messageId: number) => void;
  onJumpToMessage?: (messageId: number) => void;
}

function MessageBubble({
  otherPartyName,
  otherPartyAvatar,
  onReply,
  ...rest
}: Props) {
  return (
    <SharedMessageBubble
      {...rest}
      accentVariant="primary"
      otherParty={
        otherPartyName ? { name: otherPartyName, avatar: otherPartyAvatar } : undefined
      }
      onReply={onReply ? (msg) => onReply(msg as Message) : undefined}
    />
  );
}

export default React.memo(MessageBubble);
