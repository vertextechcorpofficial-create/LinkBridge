import type { ContentReportDetail, ContentReportItem, ContentTargetType } from "../types/reports.types";
import { useReportQueue } from "./useReportQueue";

export function useContentReports(targetType: ContentTargetType, revision: number) {
  return useReportQueue<ContentReportItem, ContentReportDetail>("content", revision, {
    target_type: targetType,
  });
}
