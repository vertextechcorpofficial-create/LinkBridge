import { directusItem, directusItemsWhereIn } from "@/lib/server/directus";
import type { CompanyReview, ReportFilters, ReviewReportDetail, ReviewReportItem, ReviewRow, ReviewStatus } from "../types/reports.types";
import { countsFor, fetchUsers, patchReport, readReport, reportRows, type ReportUpdate } from "./reports.repo";

async function enrich(rows: ReviewRow[], detail: boolean) {
  const reviews = await directusItemsWhereIn<CompanyReview>("vs_company_review", "review_id",
    [...new Set(rows.map(row => row.review_id))],
    detail ? "*" : "review_id,reviewer_user_id,company_id,review_title,overall_rating,status,is_anonymous");
  const [companies, users] = await Promise.all([
    directusItemsWhereIn<NonNullable<ReviewReportItem["company"]>>("vs_company", "company_id",
      [...new Set(reviews.map(review => review.company_id))], "company_id,company_name,company_code"),
    fetchUsers([...rows.flatMap(row => [row.reporter_user_id, row.reviewed_by_user_id]),
      ...reviews.map(review => review.reviewer_user_id)]),
  ]);
  return rows.map(row => {
    const review = reviews.find(r => r.review_id === row.review_id) ?? null;
    return {
      ...row, review,
      company: companies.find(c => c.company_id === review?.company_id) ?? null,
      reviewer: users.get(review?.reviewer_user_id ?? 0) ?? null,
      reporter: users.get(row.reporter_user_id) ?? null,
      moderator: users.get(row.reviewed_by_user_id ?? 0) ?? null,
    };
  });
}

export const fetchReviewReportCountsRepo = () => countsFor("reviews");
export async function fetchReviewReportsRepo(params: ReportFilters) {
  const [{ rows, total }, counts] = await Promise.all([
    reportRows<ReviewRow>("reviews", params), fetchReviewReportCountsRepo(),
  ]);
  return { items: await enrich(rows, false), total, counts };
}
export async function fetchReviewReportDetailRepo(id: number): Promise<ReviewReportDetail> {
  const row = await readReport<ReviewRow>("reviews", id);
  return (await enrich([row], true))[0];
}
export const patchReviewReportRepo = (row: ReviewRow, data: ReportUpdate) => patchReport("reviews", row, data);

export async function moderateCompanyReviewRepo(
  id: number, status: ReviewStatus, adminId: number, reason: string, now: string,
) {
  const review = await directusItem<CompanyReview>("vs_company_review", id, {
    method: "PATCH",
    body: { status, moderated_by_user_id: adminId, moderated_at: now, moderation_reason: reason, updated_at: now },
  });
  if (review?.status !== status) throw new Error("Review status could not be confirmed.");
  return review;
}
