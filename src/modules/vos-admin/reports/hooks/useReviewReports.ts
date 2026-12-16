import type { ReviewReportDetail, ReviewReportItem } from "../types/reports.types";
import { useReportQueue } from "./useReportQueue";

export function useReviewReports(revision: number) {
  return useReportQueue<ReviewReportItem, ReviewReportDetail>("reviews", revision);
}
