"use client";

// src/modules/client/messaging/components/MessageInput.tsx

import React from "react";
import SharedMessageInput from "@/modules/shared/messaging/components/SharedMessageInput";
import type { Message } from "../types";
import { ReplyTemplates } from "./ReplyTemplates";

interface Props {
  recipient: string;
  job?: string | null;
  disabled?: boolean;
  uploading?: boolean;
  replyingTo?: Message | null;
  onCancelReply?: () => void;
  /** Used to keep an unsent draft per conversation (sessionStorage) */
  draftKey?: string | number;
  onSend: (content: string, files: File[]) => Promise<boolean>;
}

export default function MessageInput({ recipient, job, ...props }: Props) {
  return (
    <SharedMessageInput
      {...props}
      draftTools={(insert, disabled) => (
        <ReplyTemplates recipient={recipient} job={job} insert={insert} disabled={disabled} />
      )}
      accentVariant="primary"
      draftStoragePrefix="client-messaging-draft"
      placeholder="Message…"
    />
  );
}
