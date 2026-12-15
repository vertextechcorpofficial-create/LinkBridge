"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { FileText, ImageIcon, Loader2, Paperclip, Reply, Send, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  BubbleAccentVariant,
  formatBubbleFileSize,
  SharedBubbleMessage,
} from "./bubble/bubble-types";

interface PendingFile {
  file: File;
  preview?: string;
}

export interface SharedMessageInputProps {
  draftTools?: (insert: (text: string) => void, disabled: boolean) => React.ReactNode;
  disabled?: boolean;
  uploading?: boolean;
  replyingTo?: SharedBubbleMessage | null;
  onCancelReply?: () => void;
  /** Optional key for persisting an unsent draft per conversation in sessionStorage */
  draftKey?: string | number;
  draftStoragePrefix?: string;
  accentVariant?: BubbleAccentVariant;
  placeholder?: string;
  onSend: (content: string, files: File[]) => Promise<boolean>;
}

const MAX_FILES = 5;
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB, keep in sync with upload endpoints
const ALLOWED_EXT = /\.(pdf|docx?|xlsx?|txt|zip)$/i;
const ATTACHMENT_TOAST_ID = "messaging-attachment-error";

function readDraft(prefix: string, key?: string | number): string {
  if (key === undefined || typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(`${prefix}:${key}`) ?? "";
  } catch {
    return "";
  }
}

function writeDraft(prefix: string, key: string | number | undefined, value: string) {
  if (key === undefined || typeof window === "undefined") return;
  try {
    const storageKey = `${prefix}:${key}`;
    if (value) window.sessionStorage.setItem(storageKey, value);
    else window.sessionStorage.removeItem(storageKey);
  } catch {
    /* ignore storage errors */
  }
}

const isTouchPrimary = () =>
  typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

export default function SharedMessageInput({
  draftTools,
  disabled,
  uploading,
  replyingTo,
  onCancelReply,
  draftKey,
  draftStoragePrefix = "messaging-draft",
  accentVariant = "primary",
  placeholder = "Write a message...",
  onSend,
}: SharedMessageInputProps) {
  const [content, setContent] = useState(() => readDraft(draftStoragePrefix, draftKey));
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [dragging, setDragging] = useState(false);
  const [focusTick, setFocusTick] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const pendingRef = useRef<PendingFile[]>([]);

  const isBusy = Boolean(uploading || disabled);
  const canSend = (content.trim().length > 0 || pendingFiles.length > 0) && !isBusy;

  useEffect(() => {
    pendingRef.current = pendingFiles;
  });

  useEffect(() => {
    return () => {
      pendingRef.current.forEach((pf) => pf.preview && URL.revokeObjectURL(pf.preview));
    };
  }, []);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [content]);

  useEffect(() => {
    if (!isTouchPrimary()) textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    if (focusTick === 0 || isTouchPrimary()) return;
    const frame = requestAnimationFrame(() => textareaRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [focusTick]);

  const updateContent = (value: string) => {
    setContent(value);
    writeDraft(draftStoragePrefix, draftKey, value);
  };

  const addFiles = useCallback((incoming: File[]) => {
    if (incoming.length === 0) return;

    const problems = new Set<string>();
    const accepted: PendingFile[] = [];
    const room = MAX_FILES - pendingRef.current.length;

    for (const file of incoming) {
      const isImage = file.type.startsWith("image/");
      if (!isImage && !ALLOWED_EXT.test(file.name)) {
        problems.add(`${file.name} isn't a supported file type`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE) {
        problems.add(`${file.name} is larger than ${MAX_FILE_SIZE / 1024 / 1024} MB`);
        continue;
      }
      if (accepted.length >= room) {
        problems.add(`You can attach up to ${MAX_FILES} files per message`);
        break;
      }
      accepted.push({ file, preview: isImage ? URL.createObjectURL(file) : undefined });
    }

    if (accepted.length > 0) setPendingFiles((prev) => [...prev, ...accepted]);
    if (problems.size > 0) {
      toast.error(Array.from(problems).join(". "), { id: ATTACHMENT_TOAST_ID });
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    addFiles(Array.from(e.target.files ?? []));
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (index: number) => {
    if (isBusy) return;
    setPendingFiles((prev) => {
      const target = prev[index];
      if (target?.preview) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const files = Array.from(e.clipboardData.files);
    if (files.length > 0 && !e.clipboardData.getData("text")) {
      e.preventDefault();
      addFiles(files);
    }
  };

  const hasFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  const handleDragEnter = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepthRef.current += 1;
    setDragging(true);
  };
  const handleDragLeave = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepthRef.current = 0;
    setDragging(false);
    if (!isBusy) addFiles(Array.from(e.dataTransfer.files));
  };

  const handleSend = async () => {
    if (!canSend) return;
    const ok = await onSend(
      content.trim(),
      pendingFiles.map((pf) => pf.file)
    );
    if (!ok) return;

    updateContent("");
    pendingFiles.forEach((pf) => pf.preview && URL.revokeObjectURL(pf.preview));
    setPendingFiles([]);
    if (!isTouchPrimary()) textareaRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    if (isTouchPrimary()) return;
    e.preventDefault();
    void handleSend();
  };

  const isIndigo = accentVariant === "indigo";
  const dropOverlayCls = isIndigo
    ? "border-indigo-400 bg-indigo-50/90 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300"
    : "border-primary/60 bg-primary/10 text-primary";
  const replyBannerCls = isIndigo
    ? "border-indigo-200/80 bg-indigo-50/80 text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200"
    : "border-primary/20 bg-primary/10 text-primary";
  const replyIconCls = isIndigo ? "text-indigo-600 dark:text-indigo-400" : "text-primary";
  const replyLabelCls = isIndigo ? "text-indigo-700 dark:text-indigo-300" : "text-primary";
  const fileBadgeCls = isIndigo
    ? "bg-indigo-100 text-indigo-500 dark:bg-indigo-950/40"
    : "bg-primary/10 text-primary";
  const focusCls = isIndigo
    ? "focus-within:border-indigo-400 focus-within:ring-indigo-500/20"
    : "focus-within:border-primary/50 focus-within:ring-primary/20";
  const sendActiveCls = isIndigo
    ? "cursor-pointer bg-indigo-600 text-white shadow-xs hover:bg-indigo-700 active:scale-95"
    : "cursor-pointer bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 active:scale-95";

  return (
    <div
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={(e) => hasFiles(e) && e.preventDefault()}
      onDrop={handleDrop}
      className="relative shrink-0 border-t border-border/60 bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))] font-sans"
    >
      {dragging && (
        <div
          className={cn(
            "pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-xl border-2 border-dashed text-sm font-medium backdrop-blur-xs",
            dropOverlayCls
          )}
        >
          Drop files to attach
        </div>
      )}

      {/* Replying banner */}
      <AnimatePresence>
        {replyingTo && (
          <motion.div
            layout
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ type: "spring", stiffness: 450, damping: 30 }}
            className="overflow-hidden"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={replyingTo.message_id}
                initial={{ opacity: 0, y: 6, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.99 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={cn(
                  "mb-2.5 flex items-center justify-between rounded-xl border px-3 py-2 text-xs",
                  replyBannerCls
                )}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <Reply className={cn("h-3.5 w-3.5 shrink-0", replyIconCls)} />
                  <span className={cn("shrink-0 text-[11px] font-semibold", replyLabelCls)}>
                    Replying:
                  </span>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {replyingTo.message_content ||
                      (replyingTo.attachments?.[0]?.file_name
                        ? `${replyingTo.attachments[0].mime_type?.startsWith("image/") ? "📷" : "📎"} ${replyingTo.attachments[0].file_name}`
                        : "Attachment")}
                  </span>
                </div>
                {onCancelReply && (
                  <button
                    type="button"
                    onClick={onCancelReply}
                    aria-label="Cancel reply"
                    className="ml-2 shrink-0 rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pending files */}
      {pendingFiles.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2 px-1">
          {pendingFiles.map((pf, i) => {
            const Icon = pf.file.type.startsWith("image/") ? ImageIcon : FileText;
            return (
              <li
                key={`${pf.file.name}-${i}`}
                className={cn(
                  "relative flex max-w-[220px] items-center gap-2 rounded-xl border border-border/70 bg-muted py-1.5 pl-2.5 pr-9",
                  isBusy && "opacity-60"
                )}
              >
                {pf.preview ? (
                  <Image
                    width={64}
                    height={64}
                    unoptimized
                    src={pf.preview}
                    alt={pf.file.name}
                    className="h-8 w-8 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                      fileBadgeCls
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{pf.file.name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {formatBubbleFileSize(pf.file.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  disabled={isBusy}
                  aria-label={`Remove ${pf.file.name}`}
                  className="absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground transition hover:bg-background/80 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50 max-md:size-8"
                >
                  <X className="mx-auto h-3.5 w-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Input row */}
      {draftTools?.((text) => {
        if (isBusy) return;
        updateContent(content.trim() ? content + "\n\n" + text : text);
        setFocusTick((n) => n + 1);
      }, isBusy)}
      <div className="@container flex items-end gap-3">
        <div
          data-slot="message-composer"
          className={cn(
            "relative flex min-w-0 flex-1 items-end rounded-2xl border border-border/70 bg-muted/40 px-2 @xs:px-4 py-1 shadow-2xs transition-all focus-within:ring-2",
            focusCls
          )}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={content}
            onChange={(e) => updateContent(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            readOnly={isBusy}
            aria-label="Message"
            placeholder={placeholder}
            className={cn(
              "min-h-9 min-w-0 flex-1 resize-none overflow-y-auto border-0 bg-transparent py-2 pr-2 leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none max-md:min-h-10 max-md:text-base md:text-sm",
              isBusy && "opacity-60"
            )}
            style={{ maxHeight: "120px" }}
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            title="Attach file (max 25MB)"
            aria-label="Attach file"
            className="mb-1 shrink-0 rounded-xl p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40 max-md:grid max-md:size-11 max-md:place-items-center"
          >
            <Paperclip className="h-4.5 w-4.5" />
          </button>
        </div>

        <button
          data-slot="message-send"
          type="button"
          onClick={() => void handleSend()}
          disabled={!canSend}
          aria-label="Send message"
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition-all max-md:size-11",
            canSend ? sendActiveCls : "cursor-not-allowed bg-muted text-muted-foreground/40"
          )}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="ml-0.5 h-4 w-4" />
          )}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
        onChange={handleFileChange}
        className="hidden"
      />
    </div>
  );
}
