"use client";

import React from "react";
import Image from "next/image";
import { Download, Eye, FileText, ImageIcon } from "lucide-react";
import { cn, copyToClipboard } from "@/lib/utils";
import {
  BubbleAccentVariant,
  formatBubbleFileSize,
  isImageMimeType,
  SharedBubbleAttachment,
  SharedBubbleMessage,
  SharedBubbleReactionGroup,
} from "./bubble-types";
import { BubbleActions, ReactionPills } from "./MessageBubbleActions";

interface MessageAttachmentItemProps {
  message: SharedBubbleMessage;
  attachment: SharedBubbleAttachment;
  isOwn: boolean;
  radius: string;
  accentVariant: BubbleAccentVariant;
  searchQuery?: string;
  showReactions: boolean;
  reactions?: SharedBubbleReactionGroup[];
  myReaction?: string;
  animatingReaction: string | null;
  onPreview: (doc: { fileName: string; fileUrl: string }) => void;
  onReply?: (message: SharedBubbleMessage) => void;
  onTogglePin?: (messageId: number) => void;
  onRequestDelete?: () => void;
  onReport?: (messageId: number) => void;
  onReact: (targetKey: string, emoji: string) => void;
  onPickerOpenChange: (open: boolean) => void;
}

export function MessageAttachmentItem({
  message,
  attachment,
  isOwn,
  radius,
  accentVariant,
  searchQuery,
  showReactions,
  reactions,
  myReaction,
  animatingReaction,
  onPreview,
  onReply,
  onTogglePin,
  onRequestDelete,
  onReport,
  onReact,
  onPickerOpenChange,
}: MessageAttachmentItemProps) {
  const targetKey = String(attachment.attachment_id);
  const isAttMatch = Boolean(
    searchQuery && attachment.file_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const ownSurface =
    accentVariant === "indigo"
      ? "border-indigo-500/40 bg-indigo-600 text-white"
      : "border-primary/40 bg-primary text-primary-foreground";
  const ownImageCaption =
    accentVariant === "indigo"
      ? "bg-indigo-600 text-indigo-100"
      : "bg-primary text-primary-foreground/90";
  const ownImageBorder =
    accentVariant === "indigo" ? "border-indigo-500/30" : "border-primary/30";
  const ownSubtext =
    accentVariant === "indigo" ? "text-indigo-200" : "text-primary-foreground/80";

  const handleCopyFileLink = () => {
    if (!attachment.file_path) return;
    const url = attachment.file_path.startsWith("http")
      ? attachment.file_path
      : `${window.location.origin}${attachment.file_path}`;
    void copyToClipboard(url);
  };

  const actionsNode = (
    <BubbleActions
      isOwn={isOwn}
      accentVariant={accentVariant}
      onReply={
        onReply
          ? () =>
              onReply({
                ...message,
                message_content: attachment.file_name,
                attachments: [attachment],
              })
          : undefined
      }
      onTogglePin={onTogglePin ? () => onTogglePin(message.message_id) : undefined}
      isPinned={message.is_pinned}
      onCopy={handleCopyFileLink}
      copyLabel="Copy file link"
      onDelete={onRequestDelete}
      onReport={onReport ? () => onReport(message.message_id) : undefined}
      onReact={(emoji) => onReact(targetKey, emoji)}
      myReaction={myReaction}
      animatingReaction={animatingReaction}
      onPickerOpenChange={onPickerOpenChange}
    />
  );

  return (
    <div
      className={cn(
        "group/row flex min-w-0 max-w-full items-center gap-1.5",
        isOwn ? "justify-end" : "justify-start",
        showReactions && "mb-2.5"
      )}
    >
      {isOwn && actionsNode}

      {isImageMimeType(attachment.mime_type) ? (
        <div className="group/bubble relative">
          <div
            className={cn(
              "max-w-[220px] overflow-hidden rounded-2xl border shadow-sm",
              isAttMatch && "ring-2 ring-amber-400 ring-offset-2 ring-offset-background",
              isOwn ? ownImageBorder : "border-border"
            )}
          >
            <button
              type="button"
              aria-label={`Preview ${attachment.file_name}`}
              onClick={() =>
                onPreview({ fileName: attachment.file_name, fileUrl: attachment.file_path })
              }
              className="block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            >
              <Image
                width={220}
                height={192}
                unoptimized
                src={attachment.file_path}
                alt={attachment.file_name}
                className="h-auto max-h-48 w-full cursor-pointer object-cover"
              />
            </button>
            {attachment.file_name && (
              <div
                className={cn(
                  "flex items-center justify-between gap-1 px-3 py-1.5 text-xs",
                  isOwn ? ownImageCaption : "bg-muted/70 text-muted-foreground"
                )}
              >
                <div className="flex min-w-0 items-center gap-1">
                  <ImageIcon className="h-3 w-3 shrink-0" />
                  <span
                    className={cn(
                      "truncate",
                      isAttMatch && "font-bold text-amber-500 underline"
                    )}
                  >
                    {attachment.file_name}
                  </span>
                </div>
                <a
                  href={attachment.file_path}
                  download={attachment.file_name}
                  title="Download image"
                  aria-label={`Download ${attachment.file_name}`}
                  className="p-0.5 hover:opacity-80 max-md:flex max-md:size-10 max-md:items-center max-md:justify-center max-md:p-0"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
                </a>
              </div>
            )}
          </div>

          {showReactions && reactions && (
            <ReactionPills
              reactions={reactions}
              isOwn={isOwn}
              animatingReaction={animatingReaction}
              accentVariant={accentVariant}
              onReact={(emoji) => onReact(targetKey, emoji)}
            />
          )}
        </div>
      ) : (
        <div className="group/bubble relative">
          <div
            data-slot={isOwn ? "message-bubble-own" : "message-bubble-other"}
            className={cn(
              "flex max-w-[260px] items-center gap-2 border px-3 py-2 shadow-sm",
              radius,
              isAttMatch && "ring-2 ring-amber-400 ring-offset-2 ring-offset-background",
              isOwn ? ownSurface : "border-border bg-card text-card-foreground"
            )}
          >
            <div
              className={cn(
                "shrink-0 rounded-lg p-1.5",
                isOwn ? "bg-white/20" : "bg-muted"
              )}
            >
              <FileText className="h-3.5 w-3.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium">{attachment.file_name}</p>
              {attachment.file_size ? (
                <p className={cn("text-[11px]", isOwn ? ownSubtext : "text-muted-foreground")}>
                  {formatBubbleFileSize(attachment.file_size)}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  onPreview({ fileName: attachment.file_name, fileUrl: attachment.file_path })
                }
                title="Preview document"
                aria-label={`Preview ${attachment.file_name}`}
                className="rounded-md p-1 transition hover:bg-black/10 max-md:size-10 dark:hover:bg-white/10"
              >
                <Eye className="mx-auto h-3.5 w-3.5" />
              </button>
              <a
                href={attachment.file_path}
                download={attachment.file_name}
                title="Download document"
                aria-label={`Download ${attachment.file_name}`}
                className="rounded-md p-1 transition hover:bg-black/10 max-md:flex max-md:size-10 max-md:items-center max-md:justify-center dark:hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          {showReactions && reactions && (
            <ReactionPills
              reactions={reactions}
              isOwn={isOwn}
              animatingReaction={animatingReaction}
              accentVariant={accentVariant}
              onReact={(emoji) => onReact(targetKey, emoji)}
            />
          )}
        </div>
      )}

      {!isOwn && actionsNode}
    </div>
  );
}
