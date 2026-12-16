// Shared helpers and styling accents for the unified MessageBubble component.

import type { Message, MessageAttachment, MessageReactionGroup } from "@/modules/client/messaging/types";
import { ALLOWED_REACTIONS } from "@/modules/client/messaging/types";

export type SharedBubbleMessage = Message;
export type SharedBubbleAttachment = MessageAttachment;
export type SharedBubbleReactionGroup = MessageReactionGroup;
export { ALLOWED_REACTIONS as SHARED_ALLOWED_REACTIONS };

export type BubbleAccentVariant = "indigo" | "primary";

/** Feature toggle: show or hide the Messenger-style "Seen" mini avatar beneath chat bubbles. */
export const SHOW_SEEN_AVATAR = false;

export function isImageMimeType(mime: string | null | undefined): boolean {
  return Boolean(mime?.startsWith("image/"));
}

export function formatBubbleFileSize(bytes: number | null | undefined): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function parseTimestamp(dateStr: string): Date {
  if (!dateStr) return new Date(0);
  const cleanStr = String(dateStr).replace("T", " ").replace("Z", "").trim();
  const [datePart = "", timePart = "00:00:00"] = cleanStr.split(" ");
  const [year = 1970, month = 1, day = 1] = datePart
    .split("-")
    .map((n) => parseInt(n, 10) || 0);
  const timeClean = timePart.split(".")[0] || "00:00:00";
  const [hour = 0, minute = 0, second = 0] = timeClean
    .split(":")
    .map((n) => parseInt(n, 10) || 0);
  return new Date(year, (month || 1) - 1, day || 1, hour, minute, second);
}

export function formatBubbleDateTime(dateStr: string): string {
  const messageDate = parseTimestamp(dateStr);
  if (isNaN(messageDate.getTime())) return "";

  const rawHour = messageDate.getHours();
  const minute = messageDate.getMinutes();
  const period = rawHour >= 12 ? "PM" : "AM";
  const hour12 = rawHour % 12 || 12;
  const timeStr = `${hour12}:${String(minute).padStart(2, "0")} ${period}`;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(
    messageDate.getFullYear(),
    messageDate.getMonth(),
    messageDate.getDate()
  );
  const diffDays = Math.round(
    (today.getTime() - msgDay.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) return `Today, ${timeStr}`;
  if (diffDays === 1) return `Yesterday, ${timeStr}`;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const datePart = `${months[messageDate.getMonth()]} ${messageDate.getDate()}`;
  const yearPart =
    messageDate.getFullYear() !== now.getFullYear()
      ? `, ${messageDate.getFullYear()}`
      : "";

  return `${datePart}${yearPart}, ${timeStr}`;
}
