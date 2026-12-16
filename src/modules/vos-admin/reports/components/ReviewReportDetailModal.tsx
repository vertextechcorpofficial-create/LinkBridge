import Link from "next/link";
import { RatingStars } from "@/components/shared/RatingStars";
import type { useReviewReports } from "../hooks/useReviewReports";
import type { ReviewReportDetail } from "../types/reports.types";
import { REVIEW_ACTION_META, REVIEW_REASON_META } from "../services/reports.helpers";
import { DecisionDialog } from "./DecisionDialog";
import { dateLabel, Tag, userName } from "./ReportQueue";

export function ReviewReportDetailModal({ item, queue }: {
  item: ReviewReportDetail; queue: ReturnType<typeof useReviewReports>;
}) {
  const { company, review } = item;
  return (
    <DecisionDialog item={item} queue={queue} title="Company review report" actions={REVIEW_ACTION_META}
      reason={REVIEW_REASON_META[item.reason_code]}>
      {() => <>
        <p>Reported by {userName(item.reporter, item.reporter_user_id)} · {item.reporter?.user_email}</p>
        <hr />
        {company && <Link target="_blank" className="text-base font-semibold text-primary underline"
          href={`/companies/${encodeURIComponent(company.company_code)}?tab=reviews`}>{company.company_name}</Link>}
        {review ? <>
          <div className="flex flex-wrap items-center gap-2">
            <Tag>{review.status}</Tag><Tag>{review.is_anonymous ? "Anonymous on profile" : "Public name"}</Tag>
          </div>
          <div>
            <p className="font-medium">{userName(item.reviewer, review.reviewer_user_id)} · {item.reviewer?.user_email}</p>
            <p className="text-xs text-muted-foreground">{[review.job_title, review.employment_status?.replaceAll("_", " "), dateLabel(review.created_at)].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="space-y-2 rounded-xl border p-3">
            {([
              ["Overall", review.overall_rating], ["Work-life balance", review.work_life_balance_rating],
              ["Compensation", review.compensation_rating], ["Management", review.management_rating],
              ["Career growth", review.career_growth_rating],
            ] as const).map(([label, rating]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-1 text-xs">
                {label}
                {rating ? <span className="flex items-center gap-1">
                  <RatingStars allowHalf={label === "Overall"} value={rating} className="text-xs" />
                  {rating}/5
                </span> : <span className="text-muted-foreground">Unrated</span>}
              </div>
            ))}
          </div>
          <h3 className="font-semibold">{review.review_title || "Untitled review"}</h3>
          <p className="whitespace-pre-wrap">{review.review_text}</p>
          {review.pros && <p className="whitespace-pre-wrap"><strong>Pros</strong><br />{review.pros}</p>}
          {review.cons && <p className="whitespace-pre-wrap"><strong>Cons</strong><br />{review.cons}</p>}
          {review.moderated_at && <p className="text-xs text-muted-foreground">Moderated {dateLabel(review.moderated_at)} · {review.moderation_reason}</p>}
        </> : <p>Review unavailable</p>}
      </>}
    </DecisionDialog>
  );
}
