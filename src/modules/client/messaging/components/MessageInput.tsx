"use client";

// src/modules/client/messaging/components/MessageInput.tsx

import React from "react";
import SharedMessageInput from "@/modules/shared/messaging/components/SharedMessageInput";
import type { Message } from "../types";

interface Props {
  disabled?: boolean;
  uploading?: boolean;
  replyingTo?: Message | null;
  onCancelReply?: () => void;
  /** Used to keep an unsent draft per conversation (sessionStorage) */
  draftKey?: string | number;
  onSend: (content: string, files: File[]) => Promise<boolean>;
}

export default function MessageInput(props: Props) {
  return (
    <SharedMessageInput
      {...props}
      accentVariant="indigo"
      draftStoragePrefix="client-messaging-draft"
      placeholder="Write a message..."
    />
  );
}
