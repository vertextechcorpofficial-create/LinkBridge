import type { MessageReportDetail, MessageReportItem } from "../types/reports.types";
import { useReportQueue } from "./useReportQueue";

export function useMessageReports(revision: number) {
  const queue = useReportQueue<MessageReportItem, MessageReportDetail>("messages", revision);
  async function loadMore(earlier: boolean) {
    const current = queue.detail;
    if (!current || queue.opening) return;
    const start = current.context_offset;
    const offset = earlier ? Math.max(0, start - 50) : start + current.context_messages.length;
    const next = await queue.open(current.report_id, offset);
    if (!next) return;
    const messages = earlier
      ? [...next.context_messages.slice(0, start - offset), ...current.context_messages]
      : [...current.context_messages, ...next.context_messages];
    queue.setDetail(prev => prev && prev.report_id === current.report_id ? {
      ...next, context_messages: messages, context_offset: Math.min(start, offset),
      has_more_context: messages.length < next.context_total,
    } : prev);
  }
  return { ...queue, loadMore };
}
