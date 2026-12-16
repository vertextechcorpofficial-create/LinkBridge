import { RatingStars } from "@/components/shared/RatingStars";
import { TableCell } from "@/components/ui/table";
import { useReviewReports } from "../hooks/useReviewReports";
import { REVIEW_REASON_META } from "../services/reports.helpers";
import { ReviewReportDetailModal } from "./ReviewReportDetailModal";
import { ReportQueue, Tag, userName } from "./ReportQueue";

export function ReviewReportsTab({ revision }: { revision: number }) {
  const queue = useReviewReports(revision);
  return <>
    <ReportQueue queue={queue} reasons={REVIEW_REASON_META}
      columns={["Company", "Title & rating", "Reporter", "Reason", "Review status"]}>
      {item => <>
        <TableCell className="font-medium">{item.company?.company_name ?? "Unavailable"}</TableCell>
        <TableCell className="min-w-44 max-w-64 whitespace-normal">
          <div className="line-clamp-2 wrap-anywhere">{item.review?.review_title || "Untitled review"}</div>
          {item.review && <span className="flex items-center gap-1 text-xs"><RatingStars allowHalf value={item.review.overall_rating} className="text-xs" />{item.review.overall_rating}/5</span>}
        </TableCell>
        <TableCell>{userName(item.reporter, item.reporter_user_id)}</TableCell>
        <TableCell><Tag>{REVIEW_REASON_META[item.reason_code]}</Tag></TableCell>
        <TableCell className="capitalize"><Tag>{item.review?.status.toLowerCase() ?? "Unavailable"}</Tag></TableCell>
      </>}
    </ReportQueue>
    {queue.detail && <ReviewReportDetailModal key={queue.detail.report_id} item={queue.detail} queue={queue} />}
  </>;
}
