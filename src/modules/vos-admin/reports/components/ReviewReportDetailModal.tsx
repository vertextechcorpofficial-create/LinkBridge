import Link from "next/link";
import { Building2, ExternalLink, ThumbsDown, ThumbsUp } from "lucide-react";
import { RatingStars } from "@/components/shared/RatingStars";
import type { useReviewReports } from "../hooks/useReviewReports";
import type { ReviewReportDetail } from "../types/reports.types";
import { REVIEW_ACTION_META, REVIEW_REASON_META } from "../services/reports.helpers";
import { DecisionDialog } from "./DecisionDialog";
import { dateLabel, Tag, userName } from "./ReportQueue";

export function ReviewReportDetailModal({
  item,
  queue,
}: {
  item: ReviewReportDetail;
  queue: ReturnType<typeof useReviewReports>;
}) {
  const { company, review } = item;

  return (
    <DecisionDialog
      item={item}
      queue={queue}
      title="Company review report"
      actions={REVIEW_ACTION_META}
      reason={REVIEW_REASON_META[item.reason_code]}
    >
      {() => (
        <>
          {/* Reporter & Reviewer Cards */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="space-y-1 rounded-xl border bg-background p-3 text-xs">
              <p className="text-muted-foreground">Reporter · #{item.reporter_user_id}</p>
              <p className="text-sm font-semibold">{userName(item.reporter, item.reporter_user_id)}</p>
              {item.reporter?.user_email && <p>{item.reporter.user_email}</p>}
              {item.reporter?.status && <p className="text-muted-foreground">{item.reporter.status}</p>}
            </div>

            <div className="space-y-1 rounded-xl border bg-background p-3 text-xs">
              <p className="text-muted-foreground">
                {review ? `Review author · #${review.reviewer_user_id}` : "Review author"}
              </p>
              <p className="text-sm font-semibold">
                {review ? userName(item.reviewer, review.reviewer_user_id) : "Unavailable"}
              </p>
              {item.reviewer?.user_email && <p>{item.reviewer.user_email}</p>}
              {item.reviewer?.status && <p className="text-muted-foreground">{item.reviewer.status}</p>}
              {review && (
                <Link
                  className="inline-block text-primary underline underline-offset-4"
                  target="_blank"
                  href="/linkbridge/admin/account-status"
                >
                  Account status
                </Link>
              )}
            </div>
          </div>

          {/* Target Company & Review Card */}
          <div className="space-y-4 rounded-xl border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
              <div className="flex items-center gap-2">
                <Building2 className="size-4 text-primary shrink-0" />
                {company ? (
                  <Link
                    target="_blank"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline underline-offset-4"
                    href={`/companies/${encodeURIComponent(company.company_code)}?tab=reviews`}
                  >
                    {company.company_name}
                    <ExternalLink className="size-3.5" />
                  </Link>
                ) : (
                  <span className="text-sm font-semibold">Company unavailable</span>
                )}
              </div>
              {review && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <Tag>{review.status}</Tag>
                  <Tag>{review.is_anonymous ? "Anonymous on profile" : "Public name"}</Tag>
                </div>
              )}
            </div>

            {review ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold wrap-anywhere">
                      {review.review_title || "Untitled review"}
                    </h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[
                        review.job_title,
                        review.employment_status?.replaceAll("_", " "),
                        dateLabel(review.created_at),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 rounded-lg border bg-muted/40 px-2.5 py-1.5 text-xs font-semibold">
                    <RatingStars allowHalf value={review.overall_rating} className="text-xs" />
                    <span>{review.overall_rating}/5</span>
                  </div>
                </div>

                {/* Sub-ratings grid */}
                <div className="grid gap-2 rounded-xl border bg-muted/20 p-3 sm:grid-cols-2">
                  {(
                    [
                      ["Work-life balance", review.work_life_balance_rating],
                      ["Compensation", review.compensation_rating],
                      ["Management", review.management_rating],
                      ["Career growth", review.career_growth_rating],
                    ] as const
                  ).map(([label, rating]) => (
                    <div key={label} className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      {rating ? (
                        <span className="flex items-center gap-1 font-medium">
                          <RatingStars value={rating} className="text-[11px]" />
                          <span>{rating}/5</span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Unrated</span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Main Review Body */}
                <div className="rounded-xl border bg-muted/10 p-3.5 text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">
                  {review.review_text}
                </div>

                {/* Pros & Cons Side-by-Side */}
                {(review.pros || review.cons) && (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs">
                      <p className="mb-1 flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                        <ThumbsUp className="size-3.5" /> Pros
                      </p>
                      <p className="whitespace-pre-wrap wrap-anywhere text-foreground">
                        {review.pros || "None provided"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 text-xs">
                      <p className="mb-1 flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                        <ThumbsDown className="size-3.5" /> Cons
                      </p>
                      <p className="whitespace-pre-wrap wrap-anywhere text-foreground">
                        {review.cons || "None provided"}
                      </p>
                    </div>
                  </div>
                )}

                {review.moderated_at && (
                  <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                    Last moderated {dateLabel(review.moderated_at)}
                    {review.moderation_reason ? ` · ${review.moderation_reason}` : ""}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                The live review is unavailable or has been deleted.
              </p>
            )}
          </div>

          {item.content_snapshot && (
            <details className="rounded-xl border bg-muted/20 p-3 text-xs">
              <summary className="cursor-pointer font-semibold">
                Captured snapshot at report time
              </summary>
              <div className="mt-3 space-y-2">
                <p className="font-semibold wrap-anywhere">
                  {String(item.content_snapshot.review_title || "Untitled review")}
                </p>
                <p className="whitespace-pre-wrap wrap-anywhere">
                  {String(item.content_snapshot.review_text || "—")}
                </p>
                {Boolean(item.content_snapshot.pros) && (
                  <p className="whitespace-pre-wrap wrap-anywhere">
                    <strong>Pros:</strong> {String(item.content_snapshot.pros)}
                  </p>
                )}
                {Boolean(item.content_snapshot.cons) && (
                  <p className="whitespace-pre-wrap wrap-anywhere">
                    <strong>Cons:</strong> {String(item.content_snapshot.cons)}
                  </p>
                )}
              </div>
            </details>
          )}
        </>
      )}
    </DecisionDialog>
  );
}
