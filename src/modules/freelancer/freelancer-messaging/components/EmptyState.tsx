"use client";

// src/modules/freelancer/freelancer-messaging/components/EmptyState.tsx

import React from "react";
import SharedEmptyState from "@/modules/shared/messaging/components/SharedEmptyState";

interface Props {
  message?: string;
  subMessage?: string;
}

export default function EmptyState({
  message = "Select a conversation",
  subMessage = "Choose a conversation from the left to view messages",
}: Props) {
  return (
    <SharedEmptyState
      message={message}
      subMessage={subMessage}
      accentVariant="primary"
    />
  );
}
