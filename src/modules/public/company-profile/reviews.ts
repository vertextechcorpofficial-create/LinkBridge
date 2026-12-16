import type { CompanyReview, CompanyReviewReport } from "./types";

export function averageRating(values: (number | null | undefined)[]) {
  const rated = values.filter((value): value is number => value != null && value > 0);
  return rated.length ? rated.reduce((total, score) => total + score, 0) / rated.length : 0;
}

type ReviewRatings = Partial<Pick<CompanyReview,
  "work_life_balance_rating" | "compensation_rating" | "management_rating" | "career_growth_rating"
>> & { overall_rating?: number | null };

export function resolveOverallRating(ratings: ReviewRatings) {
  if (ratings.overall_rating != null) return ratings.overall_rating;
  const average = averageRating([
    ratings.work_life_balance_rating, ratings.compensation_rating,
    ratings.management_rating, ratings.career_growth_rating,
  ]);
  return Math.round(average * 2) / 2;
}

export const employmentLabels = {
  CURRENT_EMPLOYEE: "Current Employee",
  FORMER_EMPLOYEE: "Former Employee",
} satisfies Record<NonNullable<CompanyReview["employment_status"]>, string>;

export function reviewerByline(review: Pick<CompanyReview, "is_anonymous" | "job_title" | "employment_status">) {
  const role = review.is_anonymous ? "Anonymous reviewer" : review.job_title || "Reviewer";
  return [role, review.employment_status && employmentLabels[review.employment_status]].filter(Boolean).join(" • ");
}

export const reportReasons = {
  SPAM: "Spam",
  FALSE_INFORMATION: "False or misleading information",
  HARASSMENT: "Harassment or bullying",
  HATE_SPEECH: "Hate speech or discrimination",
  PERSONAL_INFORMATION: "Personal identifying details",
  CONFIDENTIAL_INFORMATION: "Confidential or proprietary data",
  OFF_TOPIC: "Off-topic content",
  DUPLICATE: "Duplicate submission",
  FRAUDULENT_CONTENT: "Fake or fraudulent review",
  OTHER: "Other violation",
} satisfies Record<CompanyReviewReport["reason_code"], string>;

export const reportReasonOptions = Object.entries(reportReasons).map(([value, label]) => ({ value, label }));
