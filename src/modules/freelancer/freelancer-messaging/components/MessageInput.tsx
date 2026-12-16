"use client";

// src/modules/freelancer/freelancer-messaging/components/MessageInput.tsx

import React from "react";
import SharedMessageInput from "@/modules/shared/messaging/components/SharedMessageInput";
import type { Message } from "../types";

interface Props {
  disabled?: boolean;
  uploading?: boolean;
  replyingTo?: Message | null;
  onCancelReply?: () => void;
  draftKey?: string | number;
  onSend: (content: string, files: File[]) => Promise<boolean>;
}

export default function MessageInput(props: Props) {
  return (
    <SharedMessageInput
      {...props}
      accentVariant="primary"
      draftStoragePrefix="freelancer-messaging-draft"
      placeholder="Type here..."
    />
  );
}
