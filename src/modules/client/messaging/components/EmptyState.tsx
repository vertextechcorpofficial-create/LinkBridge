"use client";

// src/modules/client/messaging/components/EmptyState.tsx

import React from "react";
import SharedEmptyState from "@/modules/shared/messaging/components/SharedEmptyState";

interface Props {
  message?: string;
  subMessage?: string;
  action?: {
    label: string;
    href: string;
  };
}

export default function EmptyState({
  message = "Select a conversation",
  subMessage = "Choose a conversation from the left to start chatting",
  action,
}: Props) {
  return (
    <SharedEmptyState
      message={message}
      subMessage={subMessage}
      action={action}
      accentVariant="primary"
    />
  );
}
